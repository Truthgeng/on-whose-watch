"use client";
import { use, useEffect, useState } from "react";
import { nativeToScVal, rpc, scValToNative, xdr } from "@stellar/stellar-sdk";
import { WATCH_ID, EXPLORER, RPC_URL, read } from "@/lib/watch";
import { photoUrl, hexOf } from "@/lib/photos";
import { tokenOf } from "@/lib/token";

type Addr = string;
interface Stay { thing: bigint; terms: { guest: Addr; mediator: Addr; token: Addr; deposit: bigint; rent: bigint; check_in: bigint; return_by: bigint }; vetted: boolean; step: number; faults: number[]; started_at: bigint; returned_at: bigint; claims: { item: number; amount: bigint; late: boolean; happened_at: bigint }[] }
interface Thing { host: Addr; name: string; kind: string; items: string[]; log_len: number }
interface Ev { tx: string; at: number; to?: Addr; amount?: number; holder?: Addr }

const when = (s: number) => (s ? new Date(s * 1000).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }) : "Not yet");
const OUTCOME = ["Waiting for the guest", "Waiting for the caretaker to agree faults", "With the guest", "Being inspected", "Claim open", "Late bills window open", "Closed", "Cancelled", "Booked, waiting for check-in", "Refused on arrival, mediator deciding"];

/** Reads the contract's own payment and handover events for this stay, with their transactions. */
async function events(stay: bigint, thing: bigint, startedAt: number, toAmount: (b: bigint) => number): Promise<{ paid: Ev[]; passed: Ev[] }> {
  const server = new rpc.Server(RPC_URL);
  const h = await server.getHealth();
  // The RPC scans a limited ledger range per call, so start a little before the stay, not at the oldest ledger.
  const now = Math.floor(Date.now() / 1000);
  const from = startedAt > 0 ? startedAt - 3 * 3600 : now - 7 * 86400;
  const startLedger = Math.max(h.oldestLedger + 1, h.latestLedger - Math.ceil((now - from) / 5));
  const sym = (s: string) => xdr.ScVal.scvSymbol(s).toXDR("base64");
  const u64 = (n: bigint) => nativeToScVal(n, { type: "u64" }).toXDR("base64");
  const filters = [
    { type: "contract" as const, contractIds: [WATCH_ID], topics: [[sym("paid"), u64(stay), "*"]] },
    { type: "contract" as const, contractIds: [WATCH_ID], topics: [[sym("watch_passed"), u64(thing), "*"]] },
  ];
  const paid: Ev[] = [], passed: Ev[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < 12; page++) {
    const r = cursor ? await server.getEvents({ filters, cursor, limit: 100 }) : await server.getEvents({ filters, startLedger, limit: 100 });
    for (const e of r.events) {
      const name = scValToNative(e.topic[0]);
      const at = Math.floor(new Date(e.ledgerClosedAt).getTime() / 1000);
      const body = scValToNative(e.value) as Record<string, unknown>;
      if (name === "paid") paid.push({ tx: e.txHash, at, to: scValToNative(e.topic[2]), amount: toAmount(body.amount as bigint) });
      else passed.push({ tx: e.txHash, at, holder: scValToNative(e.topic[2]) });
    }
    if (!r.cursor || r.cursor === cursor) break;
    cursor = r.cursor;
    if (r.events.length === 0 && (paid.length || passed.length)) break;
  }
  return { paid, passed };
}

export default function Receipt({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const sid = BigInt(id);
  const [stay, setStay] = useState<Stay | null>(null);
  const [thing, setThing] = useState<Thing | null>(null);
  const [shots, setShots] = useState<(string | null)[][]>([[], [], []]);
  const [ev, setEv] = useState<{ paid: Ev[]; passed: Ev[] } | null>(null);
  const [evErr, setEvErr] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const st = await read<Stay>(WATCH_ID, "get_stay", { stay: sid });
        const th = await read<Thing>(WATCH_ID, "get_thing", { thing: st.thing });
        setStay(st); setThing(th);
        const ph = await Promise.allSettled([0, 1, 2].map((p) => read<unknown[]>(WATCH_ID, "get_photos", { stay: sid, phase: p })));
        setShots(ph.map((r) => (r.status === "fulfilled" ? r.value.map(hexOf) : [])));
        events(sid, st.thing, Number(st.started_at) || Number(st.claims[0]?.happened_at ?? 0) || Number(st.terms.check_in), tokenOf(st.terms.token).from).then(setEv).catch(() => setEvErr(true));
      } catch (e) { setErr((e as Error).message); }
    })();
  }, [sid]);

  if (err) return <main className="wrap trymain"><h1>No receipt for stay #{id}</h1><p className="lede">{err}</p></main>;
  if (!stay || !thing) return <main className="wrap trymain"><h1>Loading receipt…</h1></main>;

  const name = (a: Addr) => (a === thing.host ? "Caretaker" : a === stay.terms.guest ? "Guest" : a === stay.terms.mediator ? "Mediator" : "Vendor");
  const tok = tokenOf(stay.terms.token);
  const fmt = tok.fmt;
  const deposit = tok.from(stay.terms.deposit);
  const rent = tok.from(stay.terms.rent);
  const toGuest = ev?.paid.filter((p) => p.to === stay.terms.guest).reduce((a, p) => a + p.amount!, 0) ?? 0;
  const toHost = ev?.paid.filter((p) => p.to === thing.host).reduce((a, p) => a + p.amount!, 0) ?? 0;
  const step = Number(stay.step);

  return (
    <main className="wrap receipt">
      <div className="rhead">
        <div>
          <div className="rbrand"><svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true"><path d="M6 4h14l6 6v18H6z" fill="#FFD23F" stroke="#0E1240" strokeWidth="2.2" strokeLinejoin="round" /><circle cx="16" cy="11" r="2.6" fill="#0E1240" /><path d="M11 19h10M11 23h7" stroke="#0E1240" strokeWidth="2.2" strokeLinecap="round" /></svg>On Whose Watch</div>
          <h1>Handover receipt</h1>
          <p className="dim">Stay #{id}, {thing.name}. {step === 7 && stay.claims.some((c) => Number(c.item) === 4294967295) ? "Refused on arrival, settled by the mediator" : OUTCOME[step]}.</p>
        </div>
        <div className="row noprint">
          <button className="btn" onClick={() => window.print()}>Save as PDF or print</button>
          <a className="btn ghost" href={`/stay/${id}`}>Back to the stay</a>
        </div>
      </div>

      <section className="rsec rmoney">
        <div><span>{rent > 0 ? `Rent ${fmt(rent)} + deposit ${fmt(deposit)}` : "Deposit paid"}</span><b>{fmt(deposit + rent)}</b></div>
        <div><span>Back to the guest</span><b>{ev ? fmt(toGuest) : "…"}</b></div>
        <div><span>Paid to the caretaker</span><b>{ev ? fmt(toHost) : "…"}</b></div>
      </section>
      {evErr && <p className="note warn">The payment records could not be read just now. The testnet network keeps them for about a week. The final balances are on the contract.</p>}

      <section className="rsec">
        <h2>People</h2>
        <table className="rtable"><tbody>
          {[["Caretaker", thing.host], ["Guest", stay.terms.guest], ["Mediator", stay.terms.mediator]].map(([r, a]) => (
            <tr key={r}><td>{r}{r === "Mediator" ? (stay.vetted ? " (vetted)" : " (not vetted)") : ""}</td><td className="mono">{a}</td></tr>
          ))}
        </tbody></table>
      </section>

      <section className="rsec">
        <h2>Whose watch, and when</h2>
        <table className="rtable"><thead><tr><th>From</th><th>Responsible</th><th>Signed in</th></tr></thead><tbody>
          {(ev?.passed ?? []).map((p, i) => (
            <tr key={i}><td>{when(p.at)}</td><td>{name(p.holder!)}</td><td><a href={`${EXPLORER}/tx/${p.tx}`} target="_blank" rel="noreferrer" className="mono">{p.tx.slice(0, 10)}…</a></td></tr>
          ))}
          {!ev && <tr><td colSpan={3} className="dim">Reading the ledger…</td></tr>}
        </tbody></table>
        <p className="faint" style={{ fontSize: 13 }}>{Number(stay.started_at) === 0 ? "The guest never took over, so it stayed on the caretaker's watch throughout." : <>Guest took over {when(Number(stay.started_at))}. Back with the caretaker {when(Number(stay.returned_at))}. Any claim for something that happened after that is refused by the contract.</>}</p>
      </section>

      <section className="rsec">
        <h2>Money movements</h2>
        <table className="rtable"><thead><tr><th>When</th><th>To</th><th>Amount</th><th>Transaction</th></tr></thead><tbody>
          {(ev?.paid ?? []).filter((p) => p.amount! > 0).map((p, i) => (
            <tr key={i}><td>{when(p.at)}</td><td>{name(p.to!)}</td><td>{fmt(p.amount!)}</td><td><a href={`${EXPLORER}/tx/${p.tx}`} target="_blank" rel="noreferrer" className="mono">{p.tx.slice(0, 10)}…</a></td></tr>
          ))}
          {ev && ev.paid.length === 0 && <tr><td colSpan={4} className="dim">No payments yet.</td></tr>}
        </tbody></table>
      </section>

      <section className="rsec">
        <h2>Claims and faults</h2>
        {stay.faults.length === 0 && stay.claims.length === 0 && <p className="dim">No items were marked faulty and no damage was claimed.</p>}
        {stay.faults.length > 0 && <p>Marked faulty on arrival and agreed: {stay.faults.map((f) => thing.items[f]).join(", ")}.</p>}
        {stay.claims.map((c, i) => <p key={i}>{Number(c.item) === 4294967295 ? `The guest refused the place on arrival on ${when(Number(c.happened_at))}. Rent in question` : c.late ? `Late bill dated ${when(Number(c.happened_at))}` : `Damage to the ${(thing.items[c.item] ?? "item").toLowerCase()}`}: {fmt(tok.from(c.amount))}{Number(c.item) === 4294967295 ? ", decided by the mediator" : " claimed"}.</p>)}
      </section>

      <section className="rsec">
        <h2>Photos on record</h2>
        {[["Before arrival", 0], ["On arrival", 1], ["At checkout", 2]].map(([label, p]) => shots[p as number].length > 0 && (
          <div key={label as string} className="rphotos">
            <h3>{label}</h3>
            <div>{thing.items.map((it, i) => shots[p as number][i] && (
              <figure key={it}><img src={photoUrl(shots[p as number][i]!)} alt={`${it}, ${label}`} /><figcaption><b>{it}</b><span className="mono">{shots[p as number][i]}</span></figcaption></figure>
            ))}</div>
          </div>
        ))}
      </section>

      <section className="rsec rverify">
        <h2>Check this receipt yourself</h2>
        <p>Everything above comes from the Watch contract on Stellar testnet, not from our server. Contract <a href={`${EXPLORER}/contract/${WATCH_ID}`} target="_blank" rel="noreferrer" className="mono">{WATCH_ID}</a>, stay {id}. Each photo&apos;s file name is its SHA-256 fingerprint, and the same fingerprint is stored on-chain, so a swapped photo would not match.</p>
      </section>
    </main>
  );
}

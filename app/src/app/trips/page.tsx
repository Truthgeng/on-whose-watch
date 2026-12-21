"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Buffer } from "buffer";
import { useWallet } from "@/lib/useWallet";
import { walletSigner } from "@/lib/wallet";
import { WATCH_ID, DOLLAR_ID, call, ledgerTime } from "@/lib/watch";
import { USDC_ID, tokenOf } from "@/lib/token";
import { TEMPLATES, type Kind } from "@/lib/templates";
import { myRequests, answerRequest, getListing, getListings, money, type BookingRequest, type Listing } from "@/lib/market";
import WalletPanel from "@/components/WalletPanel";
import MediatorPicker from "@/components/MediatorPicker";
import { guestHistory } from "@/lib/host";

/** What the contract knows about this guest from earlier stays, shown before the caretaker answers. */
function GuestLine({ guest }: { guest: string }) {
  const [h, setH] = useState<{ stays: number; withClaims: number } | null>(null);
  useEffect(() => { guestHistory(guest).then(setH).catch(() => {}); }, [guest]);
  if (!h) return <span className="faint" style={{ fontSize: 13 }}>Reading this guest&apos;s past stays…</span>;
  if (h.stays === 0) return <span className="hostline new">First stay on On Whose Watch</span>;
  return <span className={`hostline ${h.withClaims ? "warn" : "good"}`}>{h.stays} past {h.stays === 1 ? "stay" : "stays"}, {h.withClaims ? `${h.withClaims} with a claim` : "no claims"}</span>;
}

const REAL: Record<Kind, { inspect: number; decide: number; late: number }> = {
  shortlet: { inspect: 1800, decide: 86400, late: 0 }, car: { inspect: 900, decide: 86400, late: 7 * 86400 },
  equipment: { inspect: 3600, decide: 86400, late: 0 }, hall: { inspect: 7200, decide: 86400, late: 0 },
};
const short = (s: string) => s.slice(0, 4) + "…" + s.slice(-4);
const STATUS = { pending: "Waiting for the caretaker", offered: "Offer ready", declined: "Declined" };

function Answer({ r, me, onDone }: { r: BookingRequest; me: string; onDone: () => void }) {
  const [mediator, setMediator] = useState("");
  const [quick, setQuick] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const offer = async () => {
    setErr(null);
    try {
      const l = await getListing(r.listingId);
      // Check before anything goes on-chain, so a clash never leaves an offer behind.
      const busyDates = (l.taken ?? []).find((x) => r.checkIn < x.checkOut && x.checkIn < r.checkOut);
      if (busyDates) throw new Error(`You already offered ${busyDates.checkIn} to ${busyDates.checkOut} to another guest. Decline this request, or cancel that offer first.`);
      const t = TEMPLATES[(l.kind as Kind) in TEMPLATES ? (l.kind as Kind) : "shortlet"];
      const rules = quick ? t.rules : { ...t.rules, inspect_secs: REAL[l.kind as Kind].inspect, decide_secs: REAL[l.kind as Kind].decide, late_secs: REAL[l.kind as Kind].late };
      const tok = tokenOf(l.currency === "usdc" ? USDC_ID : DOLLAR_ID);
      const sg = walletSigner(me);
      setBusy("Listing this stay (approve 1 of 3)");
      const thing = await call<bigint>(WATCH_ID, sg, "create", { host: me, name: l.title, kind: l.kind, items: l.items, rules: { ...rules, inspect_secs: BigInt(rules.inspect_secs), decide_secs: BigInt(rules.decide_secs), late_secs: BigInt(rules.late_secs) } });
      setBusy("Sending the offer (approve 2 of 3)");
      const lt = await ledgerTime();
      const ci = quick ? lt + 120 : Math.floor(new Date(`${r.checkIn}T14:00:00`).getTime() / 1000);
      const out = quick ? ci + 2 * 3600 : Math.floor(new Date(`${r.checkOut}T12:00:00`).getTime() / 1000);
      const stay = await call<bigint>(WATCH_ID, sg, "offer", {
        thing: thing.value,
        terms: { guest: r.guest, mediator, token: tok.id, deposit: tok.to(r.deposit), rent: tok.to(r.rent), check_in: BigInt(ci), return_by: BigInt(out) },
        photos: l.photos.map((h) => Buffer.from(h, "hex")),
      });
      setBusy("Telling the guest (approve the sign-in, 3 of 3)");
      await answerRequest(me, r.id, { status: "offered", stayId: String(stay.value) });
      onDone();
    } catch (e) { setErr((e as Error).message); } finally { setBusy(null); }
  };
  const decline = async () => { setBusy("Declining"); try { await answerRequest(me, r.id, { status: "declined" }); onDone(); } catch (e) { setErr((e as Error).message); } finally { setBusy(null); } };
  return (
    <div className="answer">
      <b style={{ fontSize: 14 }}>Choose the mediator for this stay</b>
      <MediatorPicker value={mediator} onChange={setMediator} exclude={[me, r.guest]} />
      <label className="flag" style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 14, marginTop: 10 }}>
        <input type="checkbox" checked={quick} onChange={(e) => setQuick(e.target.checked)} /> Quick test timers (check-in in 2 minutes, 90 seconds to inspect)
      </label>
      {err && <div className="note bad">{err}</div>}
      <div className="row" style={{ marginTop: 12 }}>
        <button className="btn" disabled={!!busy || !mediator} onClick={offer}>{busy ? <><span className="spin" />{busy}</> : `Send offer: ${money(r.rent, r.currency)} rent, ${money(r.deposit, r.currency)} deposit`}</button>
        <button className="btn ghost" disabled={!!busy} onClick={decline}>Decline</button>
      </div>
    </div>
  );
}

export default function Trips() {
  const w = useWallet();
  const me = w.address;
  const [reqs, setReqs] = useState<BookingRequest[] | null>(null);
  const [mine, setMine] = useState<Listing[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!me) return;
    setErr(null);
    try {
      setReqs(await myRequests(me));
      setMine((await getListings()).filter((l) => l.host === me));
    } catch (e) { setErr((e as Error).message); }
  }, [me]);
  useEffect(() => { load(); }, [load]);

  const asGuest = (reqs ?? []).filter((r) => r.guest === me);
  const asHost = (reqs ?? []).filter((r) => r.host === me);

  return (
    <main className="wrap trymain">
      <h1>My trips</h1>
      <p className="lede">Your booking requests, and requests for places you list. Connect your wallet and approve a one-time sign-in so we know it is you.</p>
      <div className="card stepcard" style={{ marginTop: 22 }}>
        <WalletPanel w={w} />
        {me && !reqs && !err && <p className="faint" style={{ fontSize: 13, marginTop: 10 }}>Approve the sign-in in your wallet to load your trips.</p>}
        {err && <div className="note bad">{err} <button className="btn small ghost" onClick={load} style={{ marginLeft: 8 }}>Try again</button></div>}
      </div>

      {reqs && (
        <div className="tripgrid">
          <section>
            <h2 className="h3" style={{ fontSize: 26 }}>Places you asked for</h2>
            {asGuest.length === 0 && <p className="dim" style={{ marginTop: 10 }}>No requests yet. <Link href="/stays" style={{ color: "var(--cobalt)", fontWeight: 700 }}>Find a shortlet</Link>.</p>}
            {asGuest.map((r) => (
              <div key={r.id} className="trip">
                <div className="lrow"><b>{r.listingTitle}</b><span className={`pill ${r.status}`}>{STATUS[r.status]}</span></div>
                <span className="dim" style={{ fontSize: 14 }}>{r.checkIn} to {r.checkOut}, {r.nights} night{r.nights === 1 ? "" : "s"}. {money(r.rent, r.currency)} rent, {money(r.deposit, r.currency)} deposit.</span>
                {r.note && <span className="faint" style={{ fontSize: 13 }}>{r.note}</span>}
                {r.stayId && <a className="btn small" href={`/stay/${r.stayId}`} style={{ justifySelf: "start" }}>Open the offer</a>}
              </div>
            ))}
          </section>
          <section>
            <h2 className="h3" style={{ fontSize: 26 }}>Requests for your places</h2>
            {mine.length === 0 && <p className="dim" style={{ marginTop: 10 }}>You have not listed anything. <a href="/list" style={{ color: "var(--cobalt)", fontWeight: 700 }}>List your place</a>.</p>}
            {mine.length > 0 && <div className="row" style={{ marginTop: 10, flexWrap: "wrap" }}>{mine.map((l) => <a key={l.id} className="btn small ghost" href={`/list?edit=${l.id}`}>Edit {l.title}</a>)}</div>}
            {mine.length > 0 && asHost.length === 0 && <p className="dim" style={{ marginTop: 10 }}>No requests yet for {mine.map((l) => l.title).join(", ")}.</p>}
            {asHost.map((r) => (
              <div key={r.id} className="trip">
                <div className="lrow"><b>{r.listingTitle}</b><span className={`pill ${r.status}`}>{r.status === "pending" ? "New request" : STATUS[r.status]}</span></div>
                <span className="dim" style={{ fontSize: 14 }}>Guest <span className="mono">{short(r.guest)}</span>, {r.checkIn} to {r.checkOut}. {money(r.rent, r.currency)} rent.</span>
                {r.message && <span style={{ fontSize: 14 }}>&ldquo;{r.message}&rdquo;</span>}
                {r.status === "pending" && <GuestLine guest={r.guest} />}
                {r.status === "pending" && (open === r.id ? <Answer r={r} me={me!} onDone={() => { setOpen(null); load(); }} /> : <button className="btn small" style={{ justifySelf: "start" }} onClick={() => setOpen(r.id)}>Answer</button>)}
                {r.stayId && <a className="btn small ghost" href={`/stay/${r.stayId}`} style={{ justifySelf: "start" }}>Open the stay</a>}
              </div>
            ))}
          </section>
        </div>
      )}
    </main>
  );
}

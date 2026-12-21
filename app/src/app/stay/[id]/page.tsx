"use client";
import { use, useCallback, useEffect, useRef, useState } from "react";
import { Keypair } from "@stellar/stellar-sdk";
import { Buffer } from "buffer";
import { WATCH_ID, DOLLAR_ID, EXPLORER, WatchError, call, fund, ledgerTime, read, sha256 } from "@/lib/watch";
import { walletSigner } from "@/lib/wallet";
import { useWallet } from "@/lib/useWallet";
import { fromFile, sample, photoUrl, hexOf, type Photo } from "@/lib/photos";
import WalletPanel from "@/components/WalletPanel";
import { tokenOf } from "@/lib/token";
import { getRecord, summary, guestHistory, mediatorHistory, mediators, type HostRecord, type MediatorInfo } from "@/lib/host";
import { ensureTrustline, signIn, startDeposit, depositStatus } from "@/lib/anchor";
import { getAgreement, signAgreement } from "@/lib/market";
import type { Agreement, Party } from "@/lib/agreement";

type Addr = string;
interface Stay {
  thing: bigint; terms: { guest: Addr; mediator: Addr; token: Addr; deposit: bigint; rent: bigint; check_in: bigint; return_by: bigint };
  rent_paid: boolean; vetted: boolean;
  step: number; holder: Addr; next_holder?: Addr | null; faults: number[];
  started_at: bigint; returned_at: bigint; deadline: bigint; late_until: bigint; disputed: bigint; late_hold: bigint;
  claims: { item: number; amount: bigint; late: boolean; happened_at: bigint }[];
}
interface Thing { host: Addr; name: string; kind: string; items: string[]; rules: { inspect_secs: bigint; decide_secs: bigint; late_secs: bigint; can_pass: boolean }; log_len: number }
type Role = "caretaker" | "guest" | "mediator" | "vendor";

const short = (s: string) => s.slice(0, 4) + "…" + s.slice(-4);
const clock = (s: number) => `${Math.floor(s / 3600) ? Math.floor(s / 3600) + ":" : ""}${String(Math.floor((s % 3600) / 60)).padStart(Math.floor(s / 3600) ? 2 : 1, "0")}:${String(s % 60).padStart(2, "0")}`;
const STEPS = ["Offered", "Booked", "Checked in", "Handed back", "Claim", "Done"];
// Contract steps: 0 offered, 1 faults marked, 2 on watch, 3 inspecting, 4 claimed, 5 late bills, 6 closed, 7 cancelled, 8 booked, 9 arrival dispute.
const stepIndex = (st: number) => ({ 0: 0, 8: 1, 9: 1, 1: 2, 2: 2, 3: 3, 4: 4, 5: 5 } as Record<number, number>)[st] ?? 6;

function Shots({ items, hashes, faults, mine, onPick, onToggle, uploading }: {
  items: string[]; hashes: (string | null)[]; faults?: number[]; mine?: (Photo | null)[];
  onPick?: (i: number) => (e: React.ChangeEvent<HTMLInputElement>) => void; onToggle?: (i: number) => void; uploading?: number | null;
}) {
  return (
    <div className="items">
      {items.map((it, i) => {
        const h = mine ? mine[i]?.hash : hashes[i];
        const src = mine ? mine[i]?.url : h ? photoUrl(h) : null;
        const f = faults?.includes(i);
        return (
          <div className={`item ${f ? "fault" : ""}`} key={it}>
            <div className="ph">{src ? <img src={src} alt={it} /> : <span>{uploading === i || uploading === -1 ? "Uploading…" : "No photo"}</span>}</div>
            <div className="meta"><b>{it}</b>
              {h && <span className="hash">{h}</span>}
              {onPick && <label className="up">{h ? "Retake" : "Add photo"}<input type="file" accept="image/*" capture="environment" hidden onChange={onPick(i)} /></label>}
              {onToggle && <label className="flag"><input type="checkbox" checked={!!f} onChange={() => onToggle(i)} /> Already faulty</label>}
              {!onToggle && f && <span className="flag" style={{ color: "var(--coral)", fontWeight: 700 }}>Marked faulty on arrival</span>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Act({ label, onClick, disabled, kind, busy }: { label: string; onClick: () => void; disabled?: boolean; kind?: string; busy: string | null }) {
  return <button className={`btn ${kind ?? ""}`} disabled={!!busy || disabled} onClick={onClick}>{label}</button>;
}

export default function StayPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const w = useWallet();
  const me = w.address;
  const [stay, setStay] = useState<Stay | null>(null);
  const [thing, setThing] = useState<Thing | null>(null);
  const [shots, setShots] = useState<(string | null)[][]>([[], [], []]);
  const [log, setLog] = useState<{ holder: Addr; since: number }[]>([]);
  const [bal, setBal] = useState<number | null>(null);
  const [missing, setMissing] = useState(false);
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  const skew = useRef(0);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string; hash?: string | null } | null>(null);
  const [mine, setMine] = useState<(Photo | null)[]>([]);
  const [faults, setFaults] = useState<number[]>([]);
  const [up, setUp] = useState<number | null>(null);
  const [claimItem, setClaimItem] = useState(0);
  const [claimAmt, setClaimAmt] = useState(20000);
  const [award, setAward] = useState(0);
  const [passTo, setPassTo] = useState("");
  const [lateAmt, setLateAmt] = useState(10000);
  const [lateWhen, setLateWhen] = useState("");
  const [copied, setCopied] = useState(false);
  const [origin, setOrigin] = useState("");
  const sid = BigInt(id);
  const [agr, setAgr] = useState<Agreement | null>(null);
  const [agrBusy, setAgrBusy] = useState(false);
  const [agrErr, setAgrErr] = useState<string | null>(null);
  const [hostRec, setHostRec] = useState<HostRecord | null>(null);
  const [medCount, setMedCount] = useState<number | null>(null);
  const [medInfo, setMedInfo] = useState<MediatorInfo | null>(null);
  const [guestHist, setGuestHist] = useState<{ stays: number; withClaims: number } | null>(null);
  const [ramp, setRamp] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const lt = await ledgerTime();
      skew.current = lt - Math.floor(Date.now() / 1000);
      const st = await read<Stay>(WATCH_ID, "get_stay", { stay: sid });
      const th = await read<Thing>(WATCH_ID, "get_thing", { thing: st.thing });
      setStay(st); setThing(th);
      const ph = await Promise.allSettled([0, 1, 2].map((p) => read<unknown[]>(WATCH_ID, "get_photos", { stay: sid, phase: p })));
      setShots(ph.map((r) => (r.status === "fulfilled" ? r.value.map(hexOf) : th.items.map(() => null))));
      const n = Number(th.log_len);
      const entries = await Promise.all(Array.from({ length: n }, (_, i) => read<{ holder: Addr; since: bigint }>(WATCH_ID, "get_log", { thing: st.thing, index: i })));
      setLog(entries.map((e) => ({ holder: e.holder, since: Number(e.since) })));
    } catch (e) {
      // The contract answers NotFound (#1), either decoded or as raw text from the simulation.
      if ((e instanceof WatchError && e.code === 1) || /Error\(Contract, #1\)|NotFound|not found/i.test(String((e as Error)?.message ?? e))) setMissing(true); else console.warn(e);
    }
  }, [sid]);
  const tokenId = stay?.terms.token;
  const loadBal = useCallback(async () => {
    if (!me || !tokenId) return setBal(null);
    const tk = tokenOf(tokenId);
    try { setBal(tk.from(await read<bigint>(tk.id, "balance", { id: me }))); } catch { setBal(0); }
  }, [me, tokenId]);

  useEffect(() => { setOrigin(window.location.origin); load(); const i = setInterval(load, 5000); return () => clearInterval(i); }, [load]);
  useEffect(() => { if (stay) getAgreement(id).then(setAgr).catch(() => {}); }, [id, !!stay]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { loadBal(); const i = setInterval(loadBal, 8000); return () => clearInterval(i); }, [loadBal]);
  useEffect(() => { const i = setInterval(() => setNow(Math.floor(Date.now() / 1000) + skew.current), 1000); return () => clearInterval(i); }, []);
  useEffect(() => { if (me) fund(me).catch(() => {}); }, [me]);
  useEffect(() => { if (thing && mine.length !== thing.items.length) setMine(thing.items.map(() => null)); }, [thing, mine.length]);
  const hostAddr = thing?.host, medAddr = stay?.terms.mediator, guestAddr = stay?.terms.guest;
  useEffect(() => {
    if (!hostAddr || !medAddr || !guestAddr) return;
    getRecord(hostAddr).then(setHostRec).catch(() => {});
    mediatorHistory(medAddr, Number(id)).then(setMedCount).catch(() => {});
    mediators().then((l) => setMedInfo(l.find((m) => m.who === medAddr) ?? null)).catch(() => {});
    guestHistory(guestAddr, Number(id)).then(setGuestHist).catch(() => {});
  }, [hostAddr, medAddr, guestAddr, id]);
  useEffect(() => { if (stay) setAward(tokenOf(stay.terms.token).from(stay.disputed)); }, [stay?.disputed]); // eslint-disable-line react-hooks/exhaustive-deps

  if (missing) return <main className="wrap trymain"><h1>No stay #{id}</h1><p className="lede">This link does not match any stay on the contract. Check the link, or <a href="/start">start a new stay</a>.</p></main>;
  if (!stay || !thing) return <main className="wrap trymain"><h1>Loading stay #{id}…</h1><p className="lede">Reading it from Stellar testnet.</p></main>;

  const tok = tokenOf(stay.terms.token);
  const fmt = tok.fmt;
  const step = Number(stay.step);
  const deposit = tok.from(stay.terms.deposit);
  const rent = tok.from(stay.terms.rent);
  const total = deposit + rent;
  const booking = Number(stay.terms.check_in) > 0;
  const deadline = Number(stay.deadline);
  const left = Math.max(0, deadline - now);
  const lateLeft = Math.max(0, Number(stay.late_until) - now);
  const roles: Record<string, Role> = { [thing.host]: "caretaker", [stay.terms.guest]: "guest", [stay.terms.mediator]: "mediator" };
  const nameOf = (a: Addr) => roles[a] ?? "vendor";
  const myRole: Role | null = !me ? null : roles[me] ?? (me === stay.holder || me === stay.next_holder ? "vendor" : null);
  const holderNow = log.length ? log[log.length - 1].holder : thing.host;
  const link = `${origin}/stay/${id}`;

  const run = async (label: string, fn: () => Promise<{ text: string; hash?: string | null }>) => {
    setBusy(label); setMsg(null);
    try { const r = await fn(); setMsg({ ok: true, ...r }); }
    catch (e) { setMsg({ ok: false, text: (e as Error).message }); }
    finally { setBusy(null); for (const ms of [0, 2500, 6000]) setTimeout(() => { load(); loadBal(); }, ms); }
  };
  const sg = () => walletSigner(me!);
  const hashes = (ps: (Photo | null)[]) => ps.map((p) => Buffer.from(p!.hash, "hex"));
  const pick = (i: number) => async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; if (!f) return; setUp(i);
    try { const p = await fromFile(f); setMine((a) => a.map((x, j) => (j === i ? p : x))); } catch (er) { setMsg({ ok: false, text: (er as Error).message }); } finally { setUp(null); }
  };
  const samples = (label: string) => async () => {
    setUp(-1);
    try { setMine(await Promise.all(thing.items.map((it, i) => sample(it, label, label === "On arrival" && faults.includes(i))))); } catch (er) { setMsg({ ok: false, text: (er as Error).message }); } finally { setUp(null); }
  };
  const allMine = mine.length > 0 && mine.every(Boolean);
  const evidence = async (s: string) => sha256(new TextEncoder().encode(s).buffer as ArrayBuffer);

  const getDollars = (need: number) => run("Getting play dollars", async () => {
    const k = Keypair.random(); await fund(k.publicKey());
    const r = await call(DOLLAR_ID, k, "mint", { to: me, amount: tok.to(need) });
    return { text: `Got ${fmt(need)} in play dollars`, hash: r.hash };
  });
  const topUp = () => {
    // Open the window now, inside the click, so the browser does not block it as a pop-up.
    const win = window.open("", "anchor", "width=480,height=760");
    run("Adding USDC by bank transfer", async () => {
      const sign = (x: string) => walletSigner(me!).signTransaction(x);
      setRamp("Adding USDC to your wallet. Approve in your wallet if it asks.");
      await ensureTrustline(me!, sign);
      setRamp("Signing in to the payment provider. Approve the sign-in in your wallet.");
      const jwt = await signIn(me!, sign);
      const { url, id: tx } = await startDeposit(jwt, me!, "10");
      if (win) win.location.href = url; else window.open(url, "_blank");
      setRamp("Complete the payment in the window that opened. This page carries on by itself.");
      for (let i = 0; i < 120; i++) {
        await new Promise((r) => setTimeout(r, 4000));
        const st = await depositStatus(jwt, tx);
        if (st.status === "completed") { setRamp(null); win?.close(); return { text: `Paid. ${st.amountOut ?? ""} USDC arrived in your wallet.` }; }
        if (st.status === "error" || st.status === "expired" || st.status === "refunded") throw new Error(`The payment did not go through (${st.status})`);
      }
      throw new Error("The payment page is still open. Finish it, then press the button again.");
    }).finally(() => setRamp(null));
  };
  const book = () => run("Booking (approve in your wallet)", async () => {
    const r = await call(WATCH_ID, sg(), "book", { stay: sid });
    return { text: `Booked. ${fmt(total)} is held by the contract. The caretaker gets the rent only when you check in.`, hash: r.hash };
  });
  const refuse = () => run("Refusing (approve in your wallet)", async () => {
    const r = await call(WATCH_ID, sg(), "refuse_arrival", { stay: sid, evidence: await evidence(`refused ${id} ${Date.now()}`) });
    return { text: "Refused. Your deposit is back, and the mediator now decides the rent.", hash: r.hash };
  });
  const noShow = () => run("Closing (approve in your wallet)", async () => ({ text: "The guest never checked in. You got the rent and the deposit went back to them.", hash: (await call(WATCH_ID, sg(), "no_show", { stay: sid })).hash }));
  const accept = () => run("Checking in (approve in your wallet)", async () => {
    const r = await call(WATCH_ID, sg(), "accept", { stay: sid, photos: hashes(mine), faults });
    setMine(thing.items.map(() => null));
    return { text: faults.length ? `Checked in with ${faults.length} item(s) marked faulty. The caretaker must agree before the rent is released.` : `Checked in. The rent went to the caretaker and it is on your watch now.`, hash: r.hash };
  });
  const agreeFaults = () => run("Agreeing (approve in your wallet)", async () => ({ text: "You agreed. It is on the guest's watch now.", hash: (await call(WATCH_ID, sg(), "agree_faults", { stay: sid })).hash }));
  const handBack = () => run("Handing back (approve in your wallet)", async () => {
    const r = await call(WATCH_ID, sg(), "hand_back", { stay: sid, photos: hashes(mine) });
    setMine(thing.items.map(() => null));
    return { text: "Handed back. The caretaker's inspection clock has started.", hash: r.hash };
  });
  const passOn = () => run("Passing on (approve in your wallet)", async () => ({ text: "Invited. They become responsible once they sign.", hash: (await call(WATCH_ID, sg(), "pass_on", { stay: sid, to: passTo.trim() })).hash }));
  const takeOver = () => run("Taking over (approve in your wallet)", async () => ({ text: "You signed. It is on your watch now.", hash: (await call(WATCH_ID, sg(), "take_over", { stay: sid })).hash }));
  const acceptBack = () => run("Accepting (approve in your wallet)", async () => ({ text: "Accepted. It is back on your watch and the guest has the deposit back.", hash: (await call(WATCH_ID, sg(), "accept_back", { stay: sid })).hash }));
  const claim = () => run("Claiming (approve in your wallet)", async () => {
    const ev = shots[2][claimItem] ? Buffer.from(shots[2][claimItem]!, "hex") : await evidence(`claim ${id} ${claimItem} ${Date.now()}`);
    const r = await call(WATCH_ID, sg(), "claim", { stay: sid, damage: [{ item: claimItem, amount: tok.to(claimAmt), evidence: ev }] });
    return { text: `Claimed ${fmt(claimAmt)} for the ${thing.items[claimItem].toLowerCase()}. The rest went back to the guest.`, hash: r.hash };
  });
  const lateTry = () => run("Trying a claim", async () => {
    await call(WATCH_ID, sg(), "claim", { stay: sid, damage: [{ item: 0, amount: tok.to(Math.min(10, deposit)), evidence: await evidence("late " + Date.now()) }] });
    return { text: "Accepted" };
  });
  const agreeClaim = () => run("Agreeing (approve in your wallet)", async () => ({ text: "You agreed. The caretaker was paid from your deposit.", hash: (await call(WATCH_ID, sg(), "agree_claim", { stay: sid })).hash }));
  const decide = () => run("Deciding (approve in your wallet)", async () => ({ text: `You awarded the caretaker ${fmt(award)}. The rest went to the guest.`, hash: (await call(WATCH_ID, sg(), "decide", { stay: sid, award: tok.to(award) })).hash }));
  const claimLate = () => run("Sending the bill (approve in your wallet)", async () => {
    const at = lateWhen ? Math.floor(new Date(lateWhen).getTime() / 1000) : Number(stay.started_at) + 1;
    const r = await call(WATCH_ID, sg(), "claim_late", { stay: sid, amount: tok.to(lateAmt), happened_at: BigInt(at), evidence: await evidence(`fine ${id} ${Date.now()}`) });
    return { text: "Late bill accepted. The guest can agree or the mediator decides.", hash: r.hash };
  });
  const cancel = () => run("Cancelling (approve in your wallet)", async () => ({ text: step === 0 ? "Offer cancelled." : "Cancelled. Everything the guest paid went back to them.", hash: (await call(WATCH_ID, sg(), "cancel", { stay: sid, by: me })).hash }));
  const overdue = () => run("Starting the clock (approve in your wallet)", async () => ({ text: "The guest did not hand back, so the inspection clock has started.", hash: (await call(WATCH_ID, sg(), "open_overdue", { stay: sid })).hash }));
  const settle = () => run("Settling (approve in your wallet)", async () => ({ text: "Settled. The money went where the rules say.", hash: (await call(WATCH_ID, sg(), "settle", { stay: sid })).hash }));

  const isHolder = me === stay.holder;
  const ARRIVAL = 4294967295; // claim item used by the contract for a refused arrival
  const arrival = stay.claims.find((c) => Number(c.item) === ARRIVAL);
  const totalClaim = stay.claims.filter((c) => Number(c.item) !== ARRIVAL).reduce((a, c) => a + tok.from(c.amount), 0);

  const signedBy = (p: Party) => !!agr?.signatures.some((x) => x.party === p);
  const trusted = signedBy("guest");
  async function signAgr() {
    if (!me) return;
    setAgrBusy(true); setAgrErr(null);
    try { setAgr(await signAgreement(me, id)); } catch (e) { setAgrErr((e as Error).message); } finally { setAgrBusy(false); }
  }

  // ---- what this person can do now
  let panel: React.ReactNode = null;
  let status = "";
  const checkBox = (
    <div className="checkbox">
      <b>Check before you pay</b>
      <ul>
        <li className={hostRec && summary(hostRec).returned === 0 ? "warn" : hostRec && !summary(hostRec).fair ? "warn" : "ok"}>
          {!hostRec ? "Reading the caretaker's record…"
            : summary(hostRec).returned === 0 ? <>This caretaker&apos;s wallet has <b>no finished stays</b>. That is normal for someone new, but check who they are before you go.</>
            : <>Caretaker: {summary(hostRec).returned} finished stays, {summary(hostRec).rejected ? <b>{summary(hostRec).rejected} rejected claim(s)</b> : "no rejected claims"}{hostRec.cancelled ? <>, <b>{hostRec.cancelled} cancelled booking(s)</b></> : ""}{hostRec.refused ? <>, <b>{hostRec.refused} guest(s) refused the place on arrival</b></> : ""}.</>}
          {" "}<a href={`/host/${thing.host}`} target="_blank" rel="noreferrer">See record</a>
        </li>
        <li className="ok">{rent > 0 ? `Rent and deposit go into the contract, not to the caretaker. The rent reaches them only when you check in, and you can refuse a place that is not as described.` : "Your deposit goes into the contract, not to the caretaker."} When your wallet asks you to approve, check it names contract <span className="mono">{WATCH_ID.slice(0, 4)}…{WATCH_ID.slice(-4)}</span>.</li>
        <li className="ok">The address bar should say <b>onwhosewatch.vercel.app</b>. A link to any other site is not us.</li>
        <li className={stay.vetted ? "ok" : "warn"}>
          {stay.vetted ? <>Mediator <b>{medInfo?.name ?? short(stay.terms.mediator)}</b> is on the <a href="/mediators" target="_blank" rel="noreferrer">vetted list</a></> : <>Mediator <span className="mono">{short(stay.terms.mediator)}</span> is <b>not on the vetted list</b></>}
          {medCount === null ? "." : medCount === 0 ? " and has not mediated a stay before." : ` and has mediated ${medCount} other stay(s).`} They decide only if there is a dispute, and can never award more than what is in question.
        </li>
      </ul>
      <div className="agreeline">
        {trusted
          ? <span>You signed the <a href={`/stay/${id}/agreement`} target="_blank" rel="noreferrer">stay agreement</a>, which names this mediator to decide any dispute.</span>
          : <><span>Before you pay, sign the <a href={`/stay/${id}/agreement`} target="_blank" rel="noreferrer">stay agreement</a>. It sets out these terms in plain words and names this mediator to decide any dispute. Signing costs nothing.</span>
            <button className="btn small" onClick={signAgr} disabled={agrBusy || !agr}>{agrBusy ? "Waiting for your wallet…" : "Sign the agreement"}</button></>}
        {agrErr && <span className="warntext">{agrErr}</span>}
      </div>
    </div>
  );
  const funding = (need: number) => bal !== null && bal < need && (tok.usdc ? (
    <div className="note warn">
      <b style={{ display: "block", marginBottom: 4 }}>Add USDC by bank transfer</b>
      You have {fmt(bal)} and need {fmt(need)}. Pay a payment provider by bank transfer and it sends USDC to your wallet. On testnet this is Stellar&apos;s test provider with pretend money, up to 9 USDC each time.
      <div className="row" style={{ marginTop: 10 }}><button className="btn small key" onClick={topUp} disabled={!!busy}>Add USDC by bank transfer</button></div>
      {ramp && <p style={{ margin: "10px 0 0", fontWeight: 600 }}>{ramp}</p>}
    </div>
  ) : (
    <div className="note warn">You have {fmt(bal)} and need {fmt(need)}. <button className="btn small key" onClick={() => getDollars(Math.ceil(need - bal))} disabled={!!busy} style={{ marginLeft: 8 }}>Get play dollars</button></div>
  ));
  const checkInUI = (payNow: boolean) => (
    <>
      <Shots items={thing.items} hashes={[]} mine={mine} onPick={pick} onToggle={(i) => setFaults((f) => (f.includes(i) ? f.filter((x) => x !== i) : [...f, i]))} faults={faults} uploading={up} />
      <div className="row"><button className="btn ghost small" onClick={samples("On arrival")} disabled={up !== null}>Use sample photos</button>
        <Act busy={busy} label={payNow ? `Pay ${fmt(total)} and check in` : "Check in"} onClick={accept} disabled={!allMine || (payNow && ((bal ?? 0) < total || !trusted))} /></div>
    </>
  );
  const when = (t: bigint) => new Date(Number(t) * 1000).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
  if (step === 0) {
    status = booking ? `Offered for check-in ${when(stay.terms.check_in)}. Waiting for the guest to book.` : "Waiting for the guest to check in and pay.";
    if (myRole === "guest") panel = booking ? (
      <>
        <h3>Book this stay</h3>
        <p className="dim">Rent {fmt(rent)} and deposit {fmt(deposit)}. Check-in from {when(stay.terms.check_in)}, back by {when(stay.terms.return_by)}. You pay now, but the caretaker gets the rent only when you check in.</p>
        {checkBox}
        {funding(total)}
        <div className="row"><Act busy={busy} label={`Pay ${fmt(total)} and book`} onClick={book} disabled={(bal ?? 0) < total || !trusted} /><Act busy={busy} label="Decline the offer" onClick={cancel} kind="ghost" /></div>
      </>
    ) : (
      <>
        <h3>Check every item and pay</h3>
        <p className="dim">Compare each item with the caretaker&apos;s photo below, take your own, and tick anything already faulty so it can never be blamed on you.</p>
        {checkBox}
        {funding(total)}
        {checkInUI(true)}
        <div className="row" style={{ marginTop: 10 }}><Act busy={busy} label="Decline the offer" onClick={cancel} kind="ghost" /></div>
      </>
    );
    else if (myRole === "caretaker") panel = (<><h3>Waiting for the guest</h3><p className="dim">Send them the link on the right. If they will not come, you can cancel. Nothing has been paid yet.</p>{guestHist && <p className="dim" style={{ marginTop: 8 }}>{guestHist.stays === 0 ? "This guest's wallet has no past stays." : `This guest has ${guestHist.stays} past stay(s), ${guestHist.withClaims} with a damage claim.`}</p>}<div className="row" style={{ marginTop: 12 }}><Act busy={busy} label="Cancel this offer" onClick={cancel} kind="ghost" /></div></>);
  } else if (step === 8) {
    const open = now >= Number(stay.terms.check_in);
    const noShowAt = Number(stay.terms.check_in) + Number(thing.rules.decide_secs);
    status = open ? "Booked. Check-in is open: the guest checks every item, or refuses a place that is not as described." : `Booked. ${fmt(total)} is held by the contract until check-in on ${when(stay.terms.check_in)}.`;
    if (myRole === "guest") panel = !open ? (
      <><h3>You are booked</h3><p className="dim">Check-in opens {when(stay.terms.check_in)} ({clock(Number(stay.terms.check_in) - now)} from now). Until then you can cancel and get everything back.</p><div className="row" style={{ marginTop: 12 }}><Act busy={busy} label={`Cancel and get ${fmt(total)} back`} onClick={cancel} kind="ghost" /></div></>
    ) : (
      <>
        <h3>Check in</h3>
        <p className="dim">Photograph every item and tick anything already faulty. When you check in, the rent goes to the caretaker and it is on your watch.</p>
        {checkInUI(false)}
        <div className="note bad" style={{ marginTop: 16 }}>
          <b style={{ display: "block", marginBottom: 4 }}>Not as described, or not there at all?</b>
          Refuse it instead of checking in. Your {fmt(deposit)} deposit comes back at once, and the mediator decides how much of the {fmt(rent)} rent, if any, the caretaker keeps. If they do not decide in time, you get it all back.
          <div className="row" style={{ marginTop: 10 }}><Act busy={busy} label="Refuse the place" onClick={refuse} kind="bad" /></div>
        </div>
      </>
    );
    else if (myRole === "caretaker") panel = now >= noShowAt
      ? (<><h3>The guest never came</h3><p className="dim">Check-in has been open long enough. Close the booking: you keep the {fmt(rent)} rent and the guest gets the deposit back.</p><div className="row" style={{ marginTop: 12 }}><Act busy={busy} label="Close as a no-show" onClick={noShow} /></div></>)
      : (<><h3>Booked</h3><p className="dim">The guest has paid {fmt(rent)} rent and {fmt(deposit)} deposit into the contract. You get the rent when they check in. If they do not come, you can close it as a no-show after {when(BigInt(noShowAt))}.</p><div className="row" style={{ marginTop: 12 }}><Act busy={busy} label="Cancel and refund the guest" onClick={cancel} kind="ghost" /></div><p className="faint" style={{ fontSize: 13, marginTop: 8 }}>Cancelling a paid booking shows on your public record.</p></>);
  } else if (step === 9) {
    status = left > 0 ? `The guest refused the place on arrival. The deposit is back with them; ${fmt(tok.from(stay.disputed))} rent is held for the mediator.` : "No decision in time, so the rent goes back to the guest.";
    if (left === 0 && me) panel = (<><h3>Time is up</h3><p className="dim">The mediator did not decide, so anyone can settle and the rent goes back to the guest.</p><div className="row" style={{ marginTop: 12 }}><Act busy={busy} label="Settle" onClick={settle} /></div></>);
    else if (myRole === "mediator") panel = (<><h3>The guest refused the place</h3><p className="dim">Compare the caretaker&apos;s photos with what the guest reports. Award the caretaker anything from 0 to {fmt(tok.from(stay.disputed))} of the rent; the rest goes back to the guest.</p><div className="row" style={{ marginTop: 12 }}><input type="number" value={award} min={0} max={tok.from(stay.disputed)} onChange={(e) => setAward(Number(e.target.value))} style={{ width: 140 }} /><Act busy={busy} label={`Award ${fmt(award)} to the caretaker`} onClick={decide} /></div></>);
    else if (myRole === "caretaker") panel = (<><h3>The guest refused the place</h3><p className="dim">The mediator decides how much rent you keep. If you accept the guest is right, refund them now.</p><div className="row" style={{ marginTop: 12 }}><Act busy={busy} label="Refund the full rent" onClick={cancel} kind="ghost" /></div></>);
  } else if (step === 1) {
    status = "The guest marked items as already faulty. Waiting for the caretaker to agree.";
    if (myRole === "caretaker") panel = (<><h3>The guest marked {stay.faults.length} item(s) faulty</h3><p className="dim">Look at their arrival photos. Once you agree, those items can never be claimed for, and the rent is released to you.</p><div className="row" style={{ marginTop: 12 }}><Act busy={busy} label="Agree to these faults" onClick={agreeFaults} /><Act busy={busy} label="Cancel and refund the guest" onClick={cancel} kind="ghost" /></div></>);
    else if (myRole === "guest") panel = (<><h3>Waiting for the caretaker to agree</h3><p className="dim">You marked {stay.faults.length} item(s) as already faulty. If the caretaker will not agree, you can cancel and get the rent and deposit back.</p><div className="row" style={{ marginTop: 12 }}><Act busy={busy} label="Cancel and get my deposit back" onClick={cancel} kind="ghost" /></div></>);
  } else if (step === 2) {
    status = `On the ${nameOf(stay.holder)}'s watch. Anything that happens now is their responsibility.`;
    const due = Number(stay.terms.return_by);
    if (myRole === "caretaker" && !isHolder) panel = now > due
      ? (<><h3>The guest is late</h3><p className="dim">They were due back {new Date(due * 1000).toLocaleString()}. Start the inspection clock without their checkout photos. Your inspection is then judged against the arrival photos.</p><div className="row" style={{ marginTop: 12 }}><Act busy={busy} label="Start the inspection clock" onClick={overdue} kind="bad" /></div></>)
      : (<><h3>On the guest&apos;s watch</h3><p className="dim">Due back {new Date(due * 1000).toLocaleString()} ({clock(due - now)} from now). If they do not hand back by then, you can start the inspection clock yourself.</p></>);
    if (stay.next_holder && me === stay.next_holder) panel = (<><h3>You have been asked to take over</h3><p className="dim">Once you sign, anything that happens is on your watch until you hand back.</p><div className="row" style={{ marginTop: 12 }}><Act busy={busy} label="Sign and take over" onClick={takeOver} /></div></>);
    else if (isHolder) panel = (
      <>
        <h3>Check out</h3>
        <p className="dim">Photograph every item as you leave it. The caretaker can only claim for what these photos and the inspection show.</p>
        <Shots items={thing.items} hashes={[]} mine={mine} onPick={pick} uploading={up} />
        <div className="row"><button className="btn ghost small" onClick={samples("At checkout")} disabled={up !== null}>Use sample photos</button><Act busy={busy} label="Hand back" onClick={handBack} disabled={!allMine} /></div>
        {thing.rules.can_pass && !stay.next_holder && (
          <div style={{ marginTop: 18 }}><p className="dim" style={{ marginBottom: 8 }}>Or pass it to a vendor, who signs to become responsible:</p>
            <div className="row"><input className="addr" style={{ flex: "1 1 260px" }} placeholder="Vendor's wallet address (G…)" value={passTo} onChange={(e) => setPassTo(e.target.value)} /><Act busy={busy} label="Invite vendor" onClick={passOn} kind="ghost" disabled={!passTo.trim()} /></div></div>
        )}
      </>
    );
  } else if (step === 3) {
    status = left > 0 ? "Handed back. The caretaker is inspecting. Silence counts as accepted." : "Inspection time is over. It is back on the caretaker's watch.";
    if (myRole === "caretaker" && left > 0) panel = (
      <>
        <h3>Inspect before the clock runs out</h3>
        <p className="dim">Compare the guest&apos;s checkout photos with yours. Claim everything in one go. Only the amount you claim is held.</p>
        <div className="row" style={{ marginTop: 12 }}><Act busy={busy} label="All good, accept it back" onClick={acceptBack} /></div>
        <div className="row" style={{ marginTop: 12 }}>
          <select value={claimItem} onChange={(e) => setClaimItem(Number(e.target.value))}>{thing.items.map((it, i) => <option key={it} value={i} disabled={stay.faults.includes(i)}>{it}{stay.faults.includes(i) ? " (already faulty)" : ""}</option>)}</select>
          <input type="number" value={claimAmt} min={1} max={deposit} onChange={(e) => setClaimAmt(Number(e.target.value))} style={{ width: 130 }} />
          <Act busy={busy} label={`Claim ${fmt(claimAmt)}`} onClick={claim} kind="bad" />
        </div>
      </>
    );
    else if (left === 0 && me) panel = (<><h3>Time is up</h3><p className="dim">Anyone can settle now. The full deposit goes back to the guest.</p><div className="row" style={{ marginTop: 12 }}><Act busy={busy} label="Settle and release the deposit" onClick={settle} /></div></>);
  } else if (step === 4) {
    status = left > 0 ? `The caretaker claimed ${fmt(tok.from(stay.disputed))}. Only that is held. The guest can agree, or the mediator decides.` : "No decision in time, so the held amount goes back to the guest.";
    if (left === 0 && me) panel = (<><h3>Time is up</h3><p className="dim">Nobody decided, so anyone can settle and the held money goes back to the guest.</p><div className="row" style={{ marginTop: 12 }}><Act busy={busy} label="Settle" onClick={settle} /></div></>);
    else if (myRole === "guest") panel = (<><h3>The caretaker claimed {fmt(tok.from(stay.disputed))}</h3><p className="dim">If it is fair, agree and it is paid from your deposit. If not, do nothing and the mediator decides. If nobody acts before the deadline, you get it back.</p><div className="row" style={{ marginTop: 12 }}><Act busy={busy} label="Agree to pay it" onClick={agreeClaim} /></div></>);
    else if (myRole === "mediator") panel = (<><h3>You decide this claim</h3><p className="dim">Look at the caretaker&apos;s photo and the guest&apos;s checkout photo of the item. Award anything from 0 to {fmt(tok.from(stay.disputed))}.</p><div className="row" style={{ marginTop: 12 }}><input type="number" value={award} min={0} max={tok.from(stay.disputed)} onChange={(e) => setAward(Number(e.target.value))} style={{ width: 140 }} /><Act busy={busy} label={`Award ${fmt(award)} to the caretaker`} onClick={decide} /></div></>);
  } else if (step === 5) {
    status = lateLeft > 0 ? `Back with the caretaker. ${fmt(tok.from(stay.late_hold))} is kept back for late bills dated during the hire.` : "The late-bill window is over.";
    if (lateLeft === 0 && me) panel = (<><h3>Late-bill window closed</h3><div className="row" style={{ marginTop: 12 }}><Act busy={busy} label="Settle and release the rest" onClick={settle} /></div></>);
    else if (myRole === "caretaker") panel = (<><h3>A bill arrived later?</h3><p className="dim">A traffic fine or toll counts only if it is dated while the guest had it. Anything dated after the return is refused.</p><div className="row" style={{ marginTop: 12 }}><input type="datetime-local" value={lateWhen} onChange={(e) => setLateWhen(e.target.value)} className="addr" style={{ width: 230 }} /><input type="number" value={lateAmt} onChange={(e) => setLateAmt(Number(e.target.value))} style={{ width: 120 }} /><Act busy={busy} label="Send late bill" onClick={claimLate} kind="bad" /></div></>);
  } else if (step === 6) {
    status = "Closed. It is on the caretaker's watch, and every dollar has gone where the rules say.";
    if (myRole === "caretaker") panel = (<><h3>Something broke after the guest left?</h3><p className="dim">Try to claim for it. The contract refuses, because it was on your watch.</p><div className="row" style={{ marginTop: 12 }}><Act busy={busy} label={`Claim for the ${thing.items[0].toLowerCase()} now`} onClick={lateTry} kind="bad" /></div></>);
  } else if (arrival) {
    status = "The guest refused the place on arrival. The deposit went back at once and the mediator settled the rent. The receipt shows the split.";
  } else {
    status = "This stay was cancelled. Anything the guest paid went back to them.";
  }

  const roleNote = !me ? null : !myRole ? "This wallet is not part of this stay. You can watch, but not act." : !panel ? "Nothing for you to do right now. This page updates by itself." : null;

  return (
    <main className="wrap trymain">
      <h1>{thing.name}</h1>
      <p className="lede">Stay #{id}. {rent > 0 ? `Rent ${fmt(rent)}, deposit ${fmt(deposit)}` : `Deposit ${fmt(deposit)}`} in {tok.name}. {status}</p>
      <div className="stepper" aria-label="Progress">
        {step === 7
          ? STEPS.slice(0, arrival ? 3 : 2).map((x, i, all) => <div key={x} className={i < all.length - 1 ? "done" : "now"}>{i < all.length - 1 ? x : arrival ? "Refused on arrival" : "Cancelled"}</div>)
          : STEPS.map((x, i) => { const at = stepIndex(step); return <div key={x} className={i < at ? "done" : i === at ? "now" : ""}>{x}</div>; })}
      </div>

      <div className="trygrid">
        <div>
          <div className={`card stepcard ${me ? "done" : "now"}`}>
            <div className="stephead"><h3>{me && myRole ? `You are the ${myRole}` : "Who are you in this stay?"}</h3>{myRole && <span className="who"><span className={`av ${myRole}`}>{myRole[0].toUpperCase()}</span>{myRole}</span>}</div>
            {!me && <p className="dim" style={{ marginBottom: 14 }}>Connect the wallet the caretaker added for you. The page then shows what you can do.</p>}
            <WalletPanel w={w} />
            {me && bal !== null && <p className="faint" style={{ fontSize: 13, marginTop: 10 }}>Your {tok.name}: {fmt(bal)}</p>}
          </div>

          {(panel || roleNote) && (
            <div className="card stepcard now">
              {panel ?? <p className="dim">{roleNote}</p>}
              {busy && <div className="note info"><span className="warm"><span className="spin" style={{ borderColor: "rgba(14,18,64,.2)", borderTopColor: "var(--ink)" }} />{busy}</span></div>}
              {msg && <div className={`note ${msg.ok ? "info" : "bad"}`}>{msg.ok ? msg.text : `Refused: ${msg.text}`}{msg.hash && <> <a href={`${EXPLORER}/tx/${msg.hash}`} target="_blank" rel="noreferrer">View transaction</a></>}</div>}
            </div>
          )}

          {(step === 3 || step === 4 || step === 9) && (
            <div className="card stepcard now">
              <div className="stephead"><h3>{step === 3 ? "Inspection clock" : "Decision clock"}</h3></div>
              <div className="countdown">{clock(left)}</div>
              <div className="bar"><i style={{ width: `${Math.min(100, (left / Number(step === 3 ? thing.rules.inspect_secs : thing.rules.decide_secs)) * 100)}%` }} /></div>
            </div>
          )}

          <div className="card stepcard">
            <div className="stephead"><h3>Photos on record</h3></div>
            <p className="dim">Each photo&apos;s fingerprint is on-chain, so nobody can swap one later.</p>
            {[["Caretaker, before arrival", 0], ["Guest, on arrival", 1], ["At checkout", 2]].map(([label, p]) =>
              shots[p as number].some(Boolean) ? <div key={label}><h4 style={{ margin: "18px 0 0", font: "700 16px var(--display)" }}>{label}</h4><Shots items={thing.items} hashes={shots[p as number]} faults={p === 0 ? undefined : stay.faults} /></div> : null)}
          </div>
        </div>

        <aside className="side">
          <div className="card watchnow">
            <span className="faint" style={{ fontSize: 13, fontWeight: 600 }}>Whose watch is it now?</span>
            <div className="big" style={{ textTransform: "capitalize" }}><span className={`av ${nameOf(holderNow)}`}>{nameOf(holderNow)[0].toUpperCase()}</span>{nameOf(holderNow)}</div>
            <span className="dim" style={{ fontSize: 14 }}>{short(holderNow)}</span>
          </div>
          {step >= 6 && <a className="btn key" href={`/stay/${id}/receipt`} style={{ width: "100%" }}>View the receipt</a>}
          <div className="card">
            <h3>Stay agreement</h3>
            <p className="dim" style={{ fontSize: 14, margin: "6px 0 12px" }}>{agr ? <>Signed by {(["guest", "caretaker", "mediator"] as Party[]).filter(signedBy).length} of 3: {(["guest", "caretaker", "mediator"] as Party[]).map((p) => `${p} ${signedBy(p) ? "signed" : "not yet"}`).join(", ")}.</> : "Reading the agreement…"} The terms of this stay in plain words, signed by each side&apos;s wallet.</p>
            <a className="btn ghost small" href={`/stay/${id}/agreement`}>Read and sign</a>
          </div>
          <div className="card">
            <h3>Share this stay</h3>
            <p className="dim" style={{ fontSize: 14, margin: "6px 0 12px" }}>Send this link to the guest and the mediator. Each opens it and connects their own wallet.</p>
            <div className="share"><span>{link}</span><button className="btn small" onClick={async () => { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>{copied ? "Copied" : "Copy"}</button></div>
            <a className="btn ghost small" style={{ marginTop: 10 }} target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(`Our handover for ${thing.name} is on On Whose Watch. Open this and connect your Stellar wallet (Testnet): ${link}`)}`}>Send on WhatsApp</a>
          </div>
          <div className="card">
            <h3>People</h3>
            <div className="history">
              {([["caretaker", thing.host], ["guest", stay.terms.guest], ["mediator", stay.terms.mediator]] as [Role, Addr][]).map(([r, a]) => (
                <div key={r}><span className={`av ${r}`}>{r[0].toUpperCase()}</span>{r}{a === me && " (you)"}{r === "caretaker" && <a href={`/host/${a}`} style={{ fontSize: 13, color: "var(--cobalt)", fontWeight: 700, textTransform: "none" }}>Record</a>}<small className="mono">{short(a)}</small></div>
              ))}
            </div>
          </div>
          <div className="card">
            <h3>Watch history</h3>
            <div className="history">
              {log.map((e, i) => <div key={i}><span className={`av ${nameOf(e.holder)}`}>{nameOf(e.holder)[0].toUpperCase()}</span>{nameOf(e.holder)}<small>from {new Date(e.since * 1000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</small></div>)}
            </div>
            {totalClaim > 0 && <p className="faint" style={{ fontSize: 13, marginTop: 10 }}>Claimed so far: {fmt(totalClaim)}</p>}
          </div>
          <p className="faint" style={{ fontSize: 12 }}>Contract <a href={`${EXPLORER}/contract/${WATCH_ID}`} target="_blank" rel="noreferrer" className="mono">{short(WATCH_ID)}</a>. Testnet only.</p>
        </aside>
      </div>
    </main>
  );
}

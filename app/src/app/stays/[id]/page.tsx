"use client";
import Link from "next/link";
import { use, useEffect, useState } from "react";
import { getListing, requestBooking, checkListing, money, type Listing, type BookingRequest } from "@/lib/market";
import { getRecord, summary, mediators, type HostRecord } from "@/lib/host";
import { photoUrl } from "@/lib/photos";
import { useWallet } from "@/lib/useWallet";
import { TEMPLATES, isLive, NEXT_NOTE, type Kind } from "@/lib/templates";
import WalletPanel from "@/components/WalletPanel";

const iso = (d: Date) => d.toISOString().slice(0, 10);

export default function ListingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const w = useWallet();
  const [l, setL] = useState<Listing | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [rec, setRec] = useState<HostRecord | null>(null);
  const [big, setBig] = useState(0);
  const [checkIn, setCheckIn] = useState(() => iso(new Date(Date.now() + 86_400_000)));
  const [checkOut, setCheckOut] = useState(() => iso(new Date(Date.now() + 3 * 86_400_000)));
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [done, setDone] = useState<BookingRequest | null>(null);
  const [fail, setFail] = useState<string | null>(null);

  useEffect(() => { getListing(id).then((x) => {
    setL(x); getRecord(x.host).then(setRec).catch(() => {});
    // Start on the first free dates from tomorrow, at the usual length for this kind of rental.
    const len = x.unit === "night" ? 2 : 1;
    let start = new Date(Date.now() + 86_400_000);
    for (let i = 0; i < 120; i++) {
      const a = iso(start), b = iso(new Date(+start + len * 86_400_000));
      if (!(x.taken ?? []).some((r) => a < r.checkOut && r.checkIn < b)) { setCheckIn(a); setCheckOut(b); break; }
      start = new Date(+start + 86_400_000);
    }
  }).catch((e) => setErr(e.message)); }, [id]);

  if (err) return <main className="wrap trymain"><h1>Place not found</h1><p className="lede">{err}. <Link href="/stays">See all shortlets</Link>.</p></main>;
  if (!l) return <main className="wrap trymain"><h1>Loading…</h1></main>;

  const t = TEMPLATES[(l.kind as Kind) in TEMPLATES ? (l.kind as Kind) : "shortlet"];
  const shots = [...(l.cover ? [{ hash: l.cover, label: "The place", cover: true }] : []), ...l.photos.map((h, i) => ({ hash: h, label: l.items[i], cover: false }))];
  const event = l.unit === "event";
  const end = event ? iso(new Date(+new Date(checkIn) + 86_400_000)) : checkOut;
  const nights = Math.max(0, Math.round((+new Date(end) - +new Date(checkIn)) / 86_400_000));
  const clashes = (l.taken ?? []).find((r) => checkIn < r.checkOut && r.checkIn < end);
  const labels = l.unit === "night" ? ["Check in", "Check out"] : l.unit === "day" ? ["Pick up", "Return"] : ["Event date", ""];
  const nice = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short" });
  const rent = +(l.price * nights).toFixed(2);
  const s = rec ? summary(rec) : null;
  const mine = w.address === l.host;

  const send = async () => {
    if (!w.address) return;
    setFail(null);
    try {
      setBusy("Signing in with your wallet. Approve the sign-in.");
      const r = await (async () => { const x = requestBooking(w.address!, { listingId: l.id, checkIn, checkOut: end, message }); setBusy(l.sample ? "Sending your request. The example caretaker answers with an offer on-chain, about 15 seconds." : "Sending your request…"); return x; })();
      setDone(r);
    } catch (e) { setFail((e as Error).message); } finally { setBusy(null); }
  };

  return (
    <main className="wrap trymain">
      <p className="faint" style={{ marginTop: 24, fontSize: 14 }}><Link href="/stays">All places</Link></p>
      {!isLive(l.kind) && <div className="note info" style={{ marginTop: 8 }}>Preview of the next version. {NEXT_NOTE} You can still try this one on testnet.</div>}
      <h1 style={{ marginTop: 8 }}>{l.title}</h1>
      <p className="lede">{l.area}. {t.label}.{l.sample ? " Example listing: the place, price and rules are modelled on real Lagos listings, but it is run by a test caretaker that answers by itself, not by a real business." : ""}</p>

      <div className="trygrid">
        <div>
          <div className="gallery">
            <img className="gbig" src={photoUrl(shots[big].hash)} alt={shots[big].label} />
            <div className="gthumbs">{shots.map((x, i) => <button key={x.hash + i} className={i === big ? "on" : ""} onClick={() => setBig(i)} aria-label={x.label}><img src={photoUrl(x.hash)} alt="" /></button>)}</div>
            <p className="faint" style={{ fontSize: 13 }}>{shots[big].cover ? "The place." : `${shots[big].label}. Each item photo is the caretaker's condition record and goes on-chain as a fingerprint with the offer.`}</p>
          </div>
          {l.description && <div className="card stepcard"><h3 className="h3">About this place</h3><p className="dim" style={{ marginTop: 8, whiteSpace: "pre-wrap" }}>{l.description}</p></div>}
          <div className="card stepcard">
            <h3 className="h3">What happens after you book</h3>
            <ol className="plain">
              <li>You pay rent and deposit into the contract when you book, not to the caretaker.</li>
              <li>At check-in you photograph every item. That is when the rent reaches the caretaker.</li>
              <li>If the place is not as described, refuse it: the deposit comes back at once and a vetted mediator decides the rent.</li>
              <li>When you leave, the caretaker has {t.real.inspect} to inspect. After that nothing can be claimed and the deposit comes back.</li>
              <li>How the stay ends goes on the caretaker&apos;s public record, the same record you are reading on this page.</li>
            </ol>
          </div>
          <div className="card stepcard">
            <h3 className="h3">What the handover covers</h3>
            <p className="dim" style={{ marginTop: 6 }}>{l.items.join(", ")}.</p>
          </div>
        </div>

        <aside className="side">
          <div className="card">
            <div className="lrow"><span className="lprice" style={{ fontSize: 26 }}>{money(l.price, l.currency)}<small>/{l.unit}</small></span></div>
            <p className="faint" style={{ fontSize: 13, margin: "4px 0 14px" }}>Deposit {money(l.deposit, l.currency)}. {l.currency === "usdc" ? "Paid in USDC, which you can get by bank transfer." : "Play dollars on testnet, free to get."}</p>
            {mine ? <p className="dim">This is your listing. Requests appear in <a href="/trips" style={{ color: "var(--cobalt)", fontWeight: 700 }}>My trips</a>.</p> : done ? (
              done.status === "offered" ? (
                <div className="note info"><b style={{ display: "block" }}>The caretaker sent you an offer</b>{done.note}<div className="row" style={{ marginTop: 10 }}><a className="btn small" href={`/stay/${done.stayId}`}>Open the offer and book</a></div></div>
              ) : (
                <div className="note info"><b style={{ display: "block" }}>Request sent</b>The caretaker will send an offer. You will see it in <a href="/trips">My trips</a>.</div>
              )
            ) : (
              <>
                <div className="dates" style={event ? { gridTemplateColumns: "1fr" } : undefined}>
                  <label>{labels[0]}<input type="date" className="addr" value={checkIn} min={iso(new Date())} onChange={(e) => { setCheckIn(e.target.value); if (e.target.value >= checkOut) setCheckOut(iso(new Date(+new Date(e.target.value) + 86_400_000))); }} /></label>
                  {!event && <label>{labels[1]}<input type="date" className="addr" value={checkOut} min={iso(new Date(+new Date(checkIn) + 86_400_000))} onChange={(e) => setCheckOut(e.target.value)} /></label>}
                </div>
                {(l.taken ?? []).length > 0 && <p className="faint" style={{ fontSize: 13, margin: "8px 0 0" }}>Already booked: {(l.taken ?? []).map((r) => event ? nice(r.checkIn) : `${nice(r.checkIn)} to ${nice(r.checkOut)}`).join(", ")}</p>}
                {clashes && <p className="note bad" style={{ margin: "8px 0 0" }}>Those dates are already booked. Pick dates outside {nice(clashes.checkIn)}{event ? "" : ` to ${nice(clashes.checkOut)}`}.</p>}
                <textarea className="addr" rows={3} placeholder="Message to the caretaker (optional)" value={message} onChange={(e) => setMessage(e.target.value)} style={{ marginTop: 10, fontFamily: "var(--body)" }} />
                <div className="money" style={{ margin: "14px 0" }}>
                  <div><span>{event ? "Hall hire, 1 event" : `${nights} ${t.unit}${nights === 1 ? "" : "s"}`}</span><b>{money(rent, l.currency)}</b></div>
                  <div><span>Deposit, comes back</span><b>{money(l.deposit, l.currency)}</b></div>
                  <div><span>Paid into the contract</span><b>{money(rent + l.deposit, l.currency)}</b></div>
                </div>
                {!w.address ? <WalletPanel w={w} label="Connect wallet to request" /> : (
                  <button className="btn big" style={{ width: "100%" }} disabled={!!busy || nights < 1 || !!clashes} onClick={send}>{busy ? <><span className="spin" />Working…</> : "Request to book"}</button>
                )}
                {busy && <p className="faint" style={{ fontSize: 13, marginTop: 8 }}>{busy}</p>}
                {fail && <div className="note bad">{fail}</div>}
                <p className="faint" style={{ fontSize: 12, marginTop: 10 }}>Nothing is paid yet. The caretaker answers with an offer, and you pay when you book it.</p>
              </>
            )}
          </div>
          <div className={`card verdictcard ${s?.fair ? "good" : s && s.returned > 0 ? "warn" : ""}`}>
            <span className="faint" style={{ fontSize: 13, fontWeight: 600 }}>Caretaker record</span>
            <div className="headline" style={{ fontSize: 24 }}>{!s ? "Reading…" : s.rejected || s.refused || s.cancelled ? `${s.returned === 0 ? "New caretaker" : `${s.returned} ${s.returned === 1 ? "stay" : "stays"}`}, with warnings` : s.returned === 0 ? "New caretaker" : `${s.returned} ${s.returned === 1 ? "stay" : "stays"}, no rejected claims`}</div>
            {s && <p style={{ fontSize: 14 }}>{s.returned === 0 ? "No finished stays yet. Nothing bad, but nothing proven either." : `${rec!.claimed} claims, ${rec!.upheld} upheld. ${s.cancelled} paid bookings cancelled. ${s.refused} guests refused the place on arrival.`}</p>}
            <a href={`/host/${l.host}`} style={{ color: "#fff", fontWeight: 700, fontSize: 14 }}>Full record</a>
          </div>
          <CheckedCard l={l} me={w.address} onChange={setL} />
        </aside>
      </div>
    </main>
  );
}

/**
 * In-person checks: a mediator on the on-chain vetted list visited the place and vouches that this
 * caretaker runs it. It does not prove legal ownership; it is the same trust step a good agent gives.
 */
function CheckedCard({ l, me, onChange }: { l: Listing; me?: string | null; onChange: (l: Listing) => void }) {
  const [canCheck, setCanCheck] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (!me || me === l.host) { setCanCheck(false); return; }
    mediators().then((m) => setCanCheck(m.some((x) => x.who === me && x.status === 1))).catch(() => setCanCheck(false));
  }, [me, l.host]);
  const checks = l.checks ?? [];
  const send = async () => {
    setBusy(true); setErr(null);
    try { onChange(await checkListing(me!, l.id, note)); setNote(""); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <div className="card" style={{ marginTop: 14 }}>
      <span className="faint" style={{ fontSize: 13, fontWeight: 600 }}>Checked in person</span>
      {checks.length === 0 ? (
        <p className="dim" style={{ fontSize: 14, margin: "6px 0 0" }}>No vetted mediator has visited this place yet. Rent still waits in the contract until you check in, and you can refuse the place on arrival.</p>
      ) : checks.map((c) => (
        <div key={c.who} style={{ marginTop: 8 }}>
          <b style={{ fontSize: 15 }}>{c.name}</b> <span className="pill offered" style={{ fontSize: 11 }}>Vetted mediator</span>
          <p style={{ fontSize: 14, margin: "4px 0 0" }}>{c.note}</p>
          <span className="faint" style={{ fontSize: 12 }}>{new Date(c.at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}. <a href="/mediators" style={{ color: "var(--cobalt)" }}>On the vetted list</a></span>
        </div>
      ))}
      {canCheck && (
        <div style={{ marginTop: 12 }}>
          <textarea className="addr" rows={3} placeholder="What you checked: you visited, met the caretaker, saw the landlord's letter or management agreement…" value={note} onChange={(e) => setNote(e.target.value)} style={{ fontFamily: "var(--body)" }} />
          <button className="btn small" style={{ marginTop: 8 }} disabled={busy || note.trim().length < 20} onClick={send}>{busy ? "Approve the sign-in in your wallet…" : "I visited this place"}</button>
          {err && <div className="note bad" style={{ marginTop: 8 }}>{err}</div>}
        </div>
      )}
    </div>
  );
}

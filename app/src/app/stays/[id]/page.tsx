"use client";
import Link from "next/link";
import { use, useEffect, useState } from "react";
import { getListing, requestBooking, money, type Listing, type BookingRequest } from "@/lib/market";
import { getRecord, summary, type HostRecord } from "@/lib/host";
import { photoUrl } from "@/lib/photos";
import { useWallet } from "@/lib/useWallet";
import { TEMPLATES, type Kind } from "@/lib/templates";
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

  useEffect(() => { getListing(id).then((x) => { setL(x); getRecord(x.host).then(setRec).catch(() => {}); }).catch((e) => setErr(e.message)); }, [id]);

  if (err) return <main className="wrap trymain"><h1>Place not found</h1><p className="lede">{err}. <Link href="/stays">See all places</Link>.</p></main>;
  if (!l) return <main className="wrap trymain"><h1>Loading…</h1></main>;

  const t = TEMPLATES[(l.kind as Kind) in TEMPLATES ? (l.kind as Kind) : "shortlet"];
  const nights = Math.max(0, Math.round((+new Date(checkOut) - +new Date(checkIn)) / 86_400_000));
  const rent = +(l.price * nights).toFixed(2);
  const s = rec ? summary(rec) : null;
  const mine = w.address === l.host;

  const send = async () => {
    if (!w.address) return;
    setFail(null);
    try {
      setBusy("Signing in with your wallet. Approve the sign-in.");
      const r = await (async () => { const x = requestBooking(w.address!, { listingId: l.id, checkIn, checkOut, message }); setBusy(l.sample ? "Sending your request. The sample caretaker answers with an offer on-chain, about 15 seconds." : "Sending your request…"); return x; })();
      setDone(r);
    } catch (e) { setFail((e as Error).message); } finally { setBusy(null); }
  };

  return (
    <main className="wrap trymain">
      <p className="faint" style={{ marginTop: 24, fontSize: 14 }}><Link href="/stays">All places</Link></p>
      <h1 style={{ marginTop: 8 }}>{l.title}</h1>
      <p className="lede">{l.area}. {t.label}.{l.sample ? " Sample listing run by a test caretaker that answers by itself." : ""}</p>

      <div className="trygrid">
        <div>
          <div className="gallery">
            <img className="gbig" src={photoUrl(l.photos[big])} alt={l.items[big]} />
            <div className="gthumbs">{l.photos.map((h, i) => <button key={h + i} className={i === big ? "on" : ""} onClick={() => setBig(i)} aria-label={l.items[i]}><img src={photoUrl(h)} alt="" /></button>)}</div>
            <p className="faint" style={{ fontSize: 13 }}>{l.items[big]}. Each photo is the caretaker&apos;s condition record and goes on-chain as a fingerprint with the offer.</p>
          </div>
          {l.description && <div className="card stepcard"><h3 className="h3">About this place</h3><p className="dim" style={{ marginTop: 8, whiteSpace: "pre-wrap" }}>{l.description}</p></div>}
          <div className="card stepcard">
            <h3 className="h3">How your money is held</h3>
            <ul className="plain">
              <li>You pay rent and deposit into the contract when you book, not to the caretaker.</li>
              <li>At check-in you photograph every item. That is when the rent reaches the caretaker.</li>
              <li>If the place is not as described, refuse it: the deposit comes back at once and a vetted mediator decides the rent.</li>
              <li>When you leave, the caretaker has {t.real.inspect} to inspect. After that nothing can be claimed and the deposit comes back.</li>
            </ul>
          </div>
          <div className="card stepcard">
            <h3 className="h3">Checklist</h3>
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
                <div className="dates">
                  <label>Check in<input type="date" className="addr" value={checkIn} min={iso(new Date())} onChange={(e) => setCheckIn(e.target.value)} /></label>
                  <label>Check out<input type="date" className="addr" value={checkOut} min={checkIn} onChange={(e) => setCheckOut(e.target.value)} /></label>
                </div>
                <textarea className="addr" rows={3} placeholder="Message to the caretaker (optional)" value={message} onChange={(e) => setMessage(e.target.value)} style={{ marginTop: 10, fontFamily: "var(--body)" }} />
                <div className="money" style={{ margin: "14px 0" }}>
                  <div><span>{nights} {t.unit}{nights === 1 ? "" : "s"} rent</span><b>{money(rent, l.currency)}</b></div>
                  <div><span>Deposit, comes back</span><b>{money(l.deposit, l.currency)}</b></div>
                  <div><span>Paid into the contract</span><b>{money(rent + l.deposit, l.currency)}</b></div>
                </div>
                {!w.address ? <WalletPanel w={w} label="Connect wallet to request" /> : (
                  <button className="btn big" style={{ width: "100%" }} disabled={!!busy || nights < 1} onClick={send}>{busy ? <><span className="spin" />Working…</> : "Request to book"}</button>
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
        </aside>
      </div>
    </main>
  );
}

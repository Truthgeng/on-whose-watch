"use client";
import { use, useEffect, useState } from "react";
import { StrKey } from "@stellar/stellar-sdk";
import { getRecord, findStays, summary, type HostRecord, type HostStay } from "@/lib/host";
import { EXPLORER } from "@/lib/watch";

const STEP = ["Waiting for guest", "Faults to agree", "Guest has it", "Inspecting", "Claim open", "Late bills window", "Closed", "Cancelled", "Booked", "Refused on arrival"];

export default function Host({ params }: { params: Promise<{ address: string }> }) {
  const { address } = use(params);
  const ok = StrKey.isValidEd25519PublicKey(address);
  const [rec, setRec] = useState<HostRecord | null>(null);
  const [stays, setStays] = useState<HostStay[] | null>(null);
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setOrigin(window.location.origin);
    if (!ok) return;
    getRecord(address).then(setRec).catch(() => setRec({ clean: 0, silent: 0, claimed: 0, upheld: 0, cancelled: 0, refused: 0 }));
    findStays(address).then(setStays).catch(() => setStays([]));
  }, [address, ok]);

  if (!ok) return <main className="wrap trymain"><h1>Not a Stellar address</h1><p className="lede">Host records live at /host/ followed by the host&apos;s wallet address, which starts with G.</p></main>;

  const s = rec ? summary(rec) : null;
  const short = address.slice(0, 4) + "…" + address.slice(-4);
  const badge = `<a href="${origin}/host/${address}"><img src="${origin}/api/badge/${address}" alt="On Whose Watch host record" height="40"></a>`;

  return (
    <main className="wrap trymain">
      <h1>Host record</h1>
      <p className="lede">Wallet <span className="mono">{short}</span>. These numbers are kept by the contract after every stay. Nobody can edit them, including the host and us.</p>

      <div className="hostgrid">
        <div className={`card verdictcard ${s?.fair ? "good" : s && s.rejected > 0 ? "warn" : ""}`}>
          <span className="faint" style={{ fontSize: 13, fontWeight: 600 }}>In plain words</span>
          <div className="headline">
            {!s ? "Reading the record…"
              : s.returned === 0 ? "No finished stays yet"
              : s.fair ? `${s.returned} ${s.returned === 1 ? "stay" : "stays"}, no rejected claims`
              : s.rejected > 0 ? `${s.rejected} of ${rec!.claimed} claims were rejected`
              : `${s.returned} ${s.returned === 1 ? "stay" : "stays"}, with warnings below`}
          </div>
          {s && s.returned > 0 && <p>{s.fair ? "Every claim this host made was agreed by the guest or upheld by the mediator, and no paid booking was cancelled or refused." : "Check the numbers: rejected claims, cancelled bookings and refused arrivals all count against a host."}</p>}
        </div>
        <div className="statgrid">
          <div className="stat"><b>{rec ? rec.clean : "…"}</b><span>accepted back with no claim</span></div>
          <div className="stat"><b>{rec ? rec.silent : "…"}</b><span>let the inspection clock run out</span></div>
          <div className="stat"><b>{rec ? rec.claimed : "…"}</b><span>claims made</span></div>
          <div className="stat"><b>{rec ? rec.upheld : "…"}</b><span>claims agreed or upheld</span></div>
          <div className="stat"><b>{rec ? rec.cancelled : "…"}</b><span>paid bookings the host cancelled</span></div>
          <div className="stat"><b>{rec ? rec.refused : "…"}</b><span>guests who refused the place on arrival</span></div>
        </div>
      </div>

      <div className="trygrid" style={{ marginTop: 20 }}>
        <div className="card">
          <h3 className="h3">Stays</h3>
          {!stays && <p className="dim" style={{ marginTop: 10 }}>Looking through the contract…</p>}
          {stays && stays.length === 0 && <p className="dim" style={{ marginTop: 10 }}>No stays found for this wallet yet.</p>}
          {stays && stays.length > 0 && (
            <div className="staylist">
              {stays.map((x) => (
                <a key={x.id} href={`/stay/${x.id}`}>
                  <b>{x.thing}</b>
                  <span>{STEP[x.step]}</span>
                  <span>{x.fmt(x.deposit)} deposit{x.claimed ? `, ${x.fmt(x.claimed)} claimed` : ""}</span>
                  <small>#{x.id}</small>
                </a>
              ))}
            </div>
          )}
        </div>
        <aside className="side">
          <div className="card">
            <h3>Show it on your listing</h3>
            <p className="dim" style={{ fontSize: 14, margin: "6px 0 12px" }}>Put this badge on your website, Instagram link page or listing. It updates by itself after every stay.</p>
            <img src={`/api/badge/${address}`} alt="Host record badge" height={40} />
            <div className="share" style={{ marginTop: 12 }}><span>{badge}</span><button className="btn small" onClick={async () => { await navigator.clipboard.writeText(badge); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>{copied ? "Copied" : "Copy"}</button></div>
            <p className="faint" style={{ fontSize: 13, marginTop: 10 }}>Or share the link to this page: <a href={`/host/${address}`}>{origin.replace(/^https?:\/\//, "")}/host/{short}</a></p>
          </div>
          <p className="faint" style={{ fontSize: 12 }}>Wallet on <a href={`${EXPLORER}/account/${address}`} target="_blank" rel="noreferrer">Stellar Expert</a>. Testnet only.</p>
        </aside>
      </div>
    </main>
  );
}

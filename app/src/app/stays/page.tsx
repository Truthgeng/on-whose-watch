"use client";
import { useEffect, useMemo, useState } from "react";
import { getListings, money, type Listing } from "@/lib/market";
import { getRecord, summary, type HostRecord } from "@/lib/host";
import { photoUrl } from "@/lib/photos";
import { TEMPLATES } from "@/lib/templates";

function HostLine({ rec }: { rec?: HostRecord | null }) {
  if (rec === undefined) return <span className="hostline">Reading caretaker record…</span>;
  if (!rec) return <span className="hostline">Record unavailable</span>;
  const s = summary(rec);
  const n = (k: number, one: string, many = one + "s") => `${k} ${k === 1 ? one : many}`;
  const warns = [s.rejected && n(s.rejected, "claim rejected", "claims rejected"), s.cancelled && n(s.cancelled, "booking cancelled", "bookings cancelled"), s.refused && n(s.refused, "guest refused on arrival", "guests refused on arrival")].filter(Boolean) as string[];
  const head = s.returned === 0 ? "New caretaker" : n(s.returned, "stay");
  if (warns.length) return <span className="hostline warn">{head}, {warns.join(", ")}</span>;
  if (s.returned === 0) return <span className="hostline new">New caretaker, no finished stays</span>;
  return <span className="hostline good">{head}, no rejected claims</span>;
}

export default function Stays() {
  const [all, setAll] = useState<Listing[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<string>("all");
  const [recs, setRecs] = useState<Record<string, HostRecord | null>>({});

  useEffect(() => { getListings().then(setAll).catch((e) => setErr(e.message)); }, []);
  useEffect(() => {
    if (!all) return;
    [...new Set(all.map((l) => l.host))].forEach((h) => getRecord(h).then((r) => setRecs((p) => ({ ...p, [h]: r }))).catch(() => setRecs((p) => ({ ...p, [h]: null }))));
  }, [all]);
  const shown = useMemo(() => (all ?? []).filter((l) => (kind === "all" || l.kind === kind) && `${l.title} ${l.area} ${l.description}`.toLowerCase().includes(q.toLowerCase())), [all, q, kind]);

  return (
    <main className="wrap trymain">
      <h1>Find a place</h1>
      <p className="lede">Every caretaker here has a public record kept by the contract: stays finished, claims rejected, bookings cancelled. Your rent and deposit are held by the contract, and the rent reaches the caretaker only when you check in.</p>
      <div className="searchbar">
        <input className="addr" placeholder="Search by area or name, like Lekki or Yaba" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" />
        <div className="tabs" style={{ marginTop: 0 }}>
          <button className={`tab ${kind === "all" ? "on" : ""}`} onClick={() => setKind("all")}>All</button>
          {Object.values(TEMPLATES).map((t) => <button key={t.kind} className={`tab ${kind === t.kind ? "on" : ""}`} onClick={() => setKind(t.kind)}>{t.label}</button>)}
        </div>
      </div>
      {err && <div className="note bad">{err}</div>}
      {!all && !err && <p className="dim" style={{ marginTop: 24 }}>Loading places…</p>}
      {all && shown.length === 0 && <div className="card" style={{ marginTop: 24 }}><h3 className="h3">Nothing here yet</h3><p className="dim">Try another area, or <a href="/list" style={{ color: "var(--cobalt)", fontWeight: 700 }}>list your own place</a>.</p></div>}
      <div className="listings">
        {shown.map((l) => (
          <a key={l.id} href={`/stays/${l.id}`} className="lcard">
            <div className="lphoto"><img src={photoUrl(l.cover ?? l.photos[0])} alt="" />{l.sample && <i className="sampletag">Example</i>}</div>
            <div className="lbody">
              <div className="lrow"><b>{l.title}</b><span className="lprice">{money(l.price, l.currency)}<small>/{l.unit}</small></span></div>
              <span className="dim" style={{ fontSize: 14 }}>{l.area}, {TEMPLATES[l.kind as keyof typeof TEMPLATES]?.label ?? l.kind}</span>
              <span className="faint" style={{ fontSize: 13 }}>Deposit {money(l.deposit, l.currency)}, returned when you check out</span>
              <HostLine rec={recs[l.host]} />
            </div>
          </a>
        ))}
      </div>
    </main>
  );
}

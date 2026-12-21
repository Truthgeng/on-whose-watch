"use client";
import { useEffect, useState } from "react";
import { mediators, type MediatorInfo } from "@/lib/host";

/** Pick a mediator from the vetted list, or paste someone else's address (shown as not vetted). */
export default function MediatorPicker({ value, onChange, exclude = [] }: { value: string; onChange: (a: string) => void; exclude?: string[] }) {
  const [list, setList] = useState<MediatorInfo[] | null>(null);
  const [custom, setCustom] = useState(false);
  useEffect(() => { mediators().then((l) => setList(l.filter((m) => m.status === 1))).catch(() => setList([])); }, []);
  useEffect(() => {
    if (!custom && list && list.length && !list.some((m) => m.who === value)) {
      const first = list.find((m) => !exclude.includes(m.who));
      if (first) onChange(first.who);
    }
  }, [list, custom, value, exclude, onChange]);
  return (
    <div className="medpick">
      {!list && <p className="faint" style={{ fontSize: 13 }}>Loading the vetted mediators…</p>}
      {list?.filter((m) => !exclude.includes(m.who)).map((m) => (
        <label key={m.who} className={`medopt ${!custom && value === m.who ? "on" : ""}`}>
          <input type="radio" name="mediator" checked={!custom && value === m.who} onChange={() => { setCustom(false); onChange(m.who); }} />
          <span><b>{m.name}</b><small>{m.note}</small></span>
          <i className="vet">Vetted</i>
        </label>
      ))}
      <label className={`medopt ${custom ? "on" : ""}`}>
        <input type="radio" name="mediator" checked={custom} onChange={() => { setCustom(true); onChange(""); }} />
        <span><b>Someone else</b><small>Both of you must already trust them. The guest is warned they are not on the vetted list.</small></span>
      </label>
      {custom && <input className="addr" placeholder="Mediator's wallet address (G…)" value={value} onChange={(e) => onChange(e.target.value.trim())} />}
      <a href="/mediators" target="_blank" rel="noreferrer" style={{ fontSize: 13, color: "var(--cobalt)", fontWeight: 700 }}>About the vetted list</a>
    </div>
  );
}

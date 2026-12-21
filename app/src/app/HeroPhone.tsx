"use client";
import { useEffect, useState } from "react";

const ITEMS = ["Standing lamp", "Smart TV", "Air conditioner", "Sofa"];
const Tick = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M3 7.5l2.6 2.5L11 4.5" fill="none" stroke="#0e1240" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
);

/** The lamp story, played on a phone: check out, inspection clock, the late call, refused. */
export default function HeroPhone() {
  const [f, setF] = useState(0); // 0..17 ticks of 700ms
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setF(16); return; }
    const i = setInterval(() => setF((x) => (x + 1) % 18), 700);
    return () => clearInterval(i);
  }, []);
  const scene = f < 6 ? 0 : f < 11 ? 1 : 2;
  const ticked = Math.min(ITEMS.length, f);
  const mins = Math.max(0, 30 - (f - 6) * 7);
  const ring = 2 * Math.PI * 64;

  return (
    <div className="phone" aria-label="Phone showing a shortlet checkout, the inspection clock, and a late claim being refused" role="img">
      <div className="screen">
        <div className="notch" />
        {scene === 0 && <>
          <div className="scr-title">Checking out</div>
          <div className="scr-sub">2-bed, Lekki Phase 1. Photo every item.</div>
          {ITEMS.map((it, i) => (
            <div className="row-item" key={it}><span className={`tick ${i < ticked ? "on" : ""}`}><Tick /></span>{it}</div>
          ))}
        </>}
        {scene === 1 && <>
          <div className="scr-title">Handed back</div>
          <div className="scr-sub">The caretaker has 30 minutes to inspect while you are still there.</div>
          <div className="ring">
            <svg viewBox="0 0 150 150"><circle cx="75" cy="75" r="64" fill="none" stroke="#e3e5f0" strokeWidth="12" />
              <circle cx="75" cy="75" r="64" fill="none" stroke="#2338ff" strokeWidth="12" strokeLinecap="round" strokeDasharray={ring} strokeDashoffset={ring * (1 - mins / 30)} style={{ transition: "stroke-dashoffset .6s ease" }} /></svg>
            <b>{String(mins).padStart(2, "0")}:00</b>
          </div>
          {mins === 0 && <div className="verdict-card yes"><b>Watch is back with the caretaker</b><span>$100 deposit returned to you</span></div>}
        </>}
        {scene === 2 && <>
          <div className="scr-title">3 hours later</div>
          <div className="bubble"><small>Caretaker</small>The lamp is broken. Pay before I refund.</div>
          {f >= 13 && <div className="verdict-card no"><b>Claim refused</b><span>The lamp was on the caretaker&apos;s watch when this was raised.</span></div>}
        </>}
        <div className="scr-dots">{[0, 1, 2].map((d) => <i key={d} className={d === scene ? "on" : ""} />)}</div>
      </div>
    </div>
  );
}

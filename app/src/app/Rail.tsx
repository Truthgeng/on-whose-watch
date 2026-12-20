"use client";
import { useEffect, useRef } from "react";

/** The watch moving like a baton: caretaker, guest, caretaker. Then a late claim bounces off. */
export default function Rail() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!;
    const ctx = c.getContext("2d")!;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    const t0 = performance.now();
    const draw = (now: number) => {
      const dpr = devicePixelRatio || 1;
      const w = c.clientWidth, h = c.clientHeight;
      if (c.width !== w * dpr) { c.width = w * dpr; c.height = h * dpr; }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const y = h * 0.5, x0 = 24, x1 = w - 24;
      const stations = [
        { x: x0, label: "Caretaker", sub: "lists and photographs" },
        { x: x0 + (x1 - x0) * 0.5, label: "Guest", sub: "checks every item, pays" },
        { x: x1, label: "Caretaker", sub: "30 min to inspect" },
      ];
      ctx.strokeStyle = "rgba(255,255,255,.12)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
      const cycle = 9000, t = reduce ? 0.62 : ((now - t0) % cycle) / cycle;
      const ease = (p: number) => p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2;
      // baton position across 0..0.6 of the cycle
      const p = Math.min(1, t / 0.6);
      const bx = p < 0.5 ? stations[0].x + (stations[1].x - stations[0].x) * ease(p * 2)
                         : stations[1].x + (stations[2].x - stations[1].x) * ease((p - 0.5) * 2);
      // trail
      const g = ctx.createLinearGradient(x0, 0, bx, 0);
      g.addColorStop(0, "rgba(242,184,75,0)"); g.addColorStop(1, "rgba(242,184,75,.9)");
      ctx.strokeStyle = g; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(bx, y); ctx.stroke();
      for (const s of stations) {
        ctx.fillStyle = "#0a0b0d"; ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(s.x, y, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      ctx.font = "600 13px Inter, sans-serif"; ctx.textBaseline = "alphabetic";
      stations.forEach((s, i) => {
        ctx.textAlign = i === 0 ? "left" : i === 2 ? "right" : "center";
        const tx = i === 0 ? s.x - 6 : i === 2 ? s.x + 6 : s.x;
        ctx.fillStyle = "#eceae4"; ctx.fillText(s.label, tx, y - 22);
        if (w >= 640) { ctx.fillStyle = "#66645f"; ctx.font = "12px Inter, sans-serif"; ctx.fillText(s.sub, tx, y + 30); }
        ctx.font = "600 13px Inter, sans-serif";
      });
      // baton
      ctx.shadowColor = "#f2b84b"; ctx.shadowBlur = 18; ctx.fillStyle = "#f2b84b";
      ctx.beginPath(); ctx.arc(bx, y, 9, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
      // late claim bouncing off after the return
      if (t > 0.68) {
        const q = Math.min(1, (t - 0.68) / 0.22);
        const target = stations[1].x;
        const hit = q < 0.55;
        const qx = hit ? x1 - (x1 - (target + 40)) * (q / 0.55) : target + 40 + 60 * ((q - 0.55) / 0.45);
        ctx.globalAlpha = hit ? 1 : 1 - (q - 0.55) / 0.45;
        ctx.fillStyle = "#ff6b6b"; ctx.font = "600 12px Inter, sans-serif"; ctx.textAlign = "center";
        ctx.fillText(hit ? "\"the lamp is broken\"" : "refused: not on guest's watch", qx, y - 46);
        ctx.beginPath(); ctx.arc(qx, y - 6 - 10, 4, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      }
      if (!reduce) raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);
  return <canvas ref={ref} aria-label="The watch passes from caretaker to guest and back. A late claim is refused." />;
}

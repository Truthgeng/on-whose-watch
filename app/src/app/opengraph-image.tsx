import { ImageResponse } from "next/og";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "On Whose Watch. Hand it over. Get it back.";
export default function OG() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", background: "#2338ff", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, color: "#fff" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20, fontSize: 40, fontWeight: 700 }}>
          <svg width="64" height="64" viewBox="0 0 32 32"><path d="M6 4h14l6 6v18H6z" fill="#FFD23F" stroke="#0E1240" strokeWidth="2.2" strokeLinejoin="round" /><circle cx="16" cy="11" r="2.6" fill="#0E1240" /><path d="M11 19h10M11 23h7" stroke="#0E1240" strokeWidth="2.2" strokeLinecap="round" /></svg>
          On Whose Watch
        </div>
        <div style={{ display: "flex", flexDirection: "column", fontSize: 120, fontWeight: 800, lineHeight: 0.95, letterSpacing: -4 }}>
          <span>Hand it over.</span>
          <span style={{ color: "#FFD23F" }}>Get it back.</span>
        </div>
        <div style={{ fontSize: 32, color: "rgba(255,255,255,.82)" }}>Your caution fee, protected by the clock. Live on Stellar testnet.</div>
      </div>
    ),
    size,
  );
}

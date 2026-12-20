import { ImageResponse } from "next/og";
export const size = { width: 180, height: 180 };
export const contentType = "image/png";
export default function Icon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", background: "#2338ff", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <svg width="120" height="120" viewBox="0 0 32 32"><path d="M6 4h14l6 6v18H6z" fill="#FFD23F" stroke="#0E1240" strokeWidth="2.2" strokeLinejoin="round" /><circle cx="16" cy="11" r="2.6" fill="#0E1240" /><path d="M11 19h10M11 23h7" stroke="#0E1240" strokeWidth="2.2" strokeLinecap="round" /></svg>
      </div>
    ),
    size,
  );
}

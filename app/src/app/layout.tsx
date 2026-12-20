import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const sans = Inter({ subsets: ["latin"], variable: "--sans" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--mono" });

export const metadata: Metadata = {
  title: "On Whose Watch",
  description: "A handover layer on Stellar. A host can only claim for what happened on your watch.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body>
        <nav className="nav">
          <a href="/" className="brand"><span className="dot" />On Whose Watch</a>
          <div className="navr">
            <span className="pill net">Stellar testnet</span>
            <a className="btn ghost" href="https://github.com/Truthgeng/on-whose-watch">Code</a>
            <a className="btn" href="/try">Try a handover</a>
          </div>
        </nav>
        {children}
      </body>
    </html>
  );
}

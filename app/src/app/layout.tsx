import type { Metadata } from "next";
import { Bricolage_Grotesque, Figtree } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--display", weight: ["500", "700", "800"] });
const body = Figtree({ subsets: ["latin"], variable: "--body" });

export const metadata: Metadata = {
  metadataBase: new URL("https://onwhosewatch.vercel.app"),
  title: "On Whose Watch",
  description: "Hand it over. Get it back. A handover layer on Stellar: a host can only claim for what happened on your watch.",
};

function Tag() {
  return (
    <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden="true">
      <path d="M6 4h14l6 6v18H6z" fill="#FFD23F" stroke="#0E1240" strokeWidth="2.2" strokeLinejoin="round" />
      <circle cx="16" cy="11" r="2.6" fill="#0E1240" />
      <path d="M11 19h10M11 23h7" stroke="#0E1240" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body>
        <nav className="nav">
          <Link href="/" className="brand" aria-label="On Whose Watch home"><Tag /><span className="brandname">On Whose Watch</span></Link>
          <div className="navr">
            <Link className="navlink" href="/stays">Find a shortlet</Link>
            <Link className="navlink hide-sm" href="/list">List your place</Link>
            <Link className="navlink hide-sm" href="/trips">My trips</Link>
            <a className="btn" href="/try">Try the demo</a>
          </div>
        </nav>
        {children}
      </body>
    </html>
  );
}

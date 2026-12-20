"use client";
import type { useWallet } from "@/lib/useWallet";

const short = (s: string) => s.slice(0, 4) + "…" + s.slice(-4);

/** Connect button, the Testnet switch guide, and the connected address. */
export default function WalletPanel({ w, label = "Connect wallet" }: { w: ReturnType<typeof useWallet>; label?: string }) {
  if (w.address) {
    return (
      <div className="row">
        <span className="who"><span className="av guest">✓</span>Connected <span className="mono">{short(w.address)}</span></span>
        <button className="btn ghost small" onClick={w.close}>Disconnect</button>
      </div>
    );
  }
  return (
    <>
      {!w.needNet && (
        <div className="row">
          <button className="btn" onClick={w.open} disabled={w.connecting}>{w.connecting && <span className="spin" />}{label}</button>
          <span className="faint" style={{ fontSize: 13 }}>Varial (Freighter), xBull, Lobstr, Albedo, Hana and other Stellar wallets</span>
        </div>
      )}
      {w.needNet && (
        <div className="netguide" role="status">
          <b>Switch your wallet to Testnet</b>
          <span className="dim">Wallet <span className="mono">{short(w.needNet)}</span> is connected but on another network. Stellar wallets only let you change this inside the wallet:</span>
          <ol>
            <li>Open your wallet extension.</li>
            <li>Tap the network name at the top (Mainnet or Public) and pick Testnet.</li>
          </ol>
          <div className="row">
            <span className="watching"><span className="spin" />Watching your wallet. This continues by itself once it is on Testnet.</span>
            <button className="btn ghost small" onClick={w.close}>Cancel</button>
          </div>
        </div>
      )}
      {w.error && <div className="note bad">{w.error}</div>}
    </>
  );
}

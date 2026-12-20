"use client";
import { useCallback, useEffect, useState } from "react";
import { connect, disconnect, onTestnet } from "./wallet";

/** Connects a Stellar wallet and waits for it to be on Testnet before handing back the address. */
export function useWallet() {
  const [address, setAddress] = useState<string | null>(null);
  const [needNet, setNeedNet] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const open = useCallback(async () => {
    setConnecting(true); setError(null);
    try {
      const a = await connect();
      if ((await onTestnet()) === false) setNeedNet(a); else setAddress(a);
    } catch (e) {
      setError(String((e as Error)?.message ?? e).slice(0, 160));
    } finally { setConnecting(false); }
  }, []);
  const close = useCallback(async () => { await disconnect(); setAddress(null); setNeedNet(null); }, []);

  useEffect(() => {
    if (!needNet) return;
    const i = setInterval(async () => { if ((await onTestnet()) === true) { setAddress(needNet); setNeedNet(null); } }, 2000);
    return () => clearInterval(i);
  }, [needNet]);

  return { address, needNet, connecting, error, open, close };
}

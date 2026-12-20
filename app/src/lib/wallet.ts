"use client";
/**
 * Optional real wallet for the guest, through Stellar Wallets Kit
 * (Varial/Freighter, xBull, Lobstr, Albedo, Hana and others).
 * Loaded only in the browser and only when someone asks to connect.
 */
import { NETWORK, type Signer } from "./watch";

type Kit = typeof import("@creit.tech/stellar-wallets-kit").StellarWalletsKit;
let kit: Promise<Kit> | null = null;

function load(): Promise<Kit> {
  kit ??= (async () => {
    const [{ StellarWalletsKit, Networks }, { defaultModules }] = await Promise.all([
      import("@creit.tech/stellar-wallets-kit"),
      import("@creit.tech/stellar-wallets-kit/modules/utils"),
    ]);
    StellarWalletsKit.init({ modules: defaultModules(), network: Networks.TESTNET });
    return StellarWalletsKit;
  })();
  return kit;
}

/** Opens the wallet picker and returns the chosen address. */
export async function connect(): Promise<string> {
  const k = await load();
  return (await k.authModal()).address;
}

export async function disconnect() {
  try { await (await load()).disconnect(); } catch {}
}

/** True if the wallet says it is on testnet, false if not, null if it won't say. */
export async function onTestnet(): Promise<boolean | null> {
  try {
    const n = await (await load()).getNetwork();
    return n.networkPassphrase === NETWORK;
  } catch {
    return null;
  }
}

export function walletSigner(address: string): Signer {
  return {
    publicKey: address,
    signTransaction: async (xdr: string) => {
      const r = await (await load()).signTransaction(xdr, { networkPassphrase: NETWORK, address });
      return { signedTxXdr: r.signedTxXdr, signerAddress: r.signerAddress ?? address };
    },
    signAuthEntry: async (entry: string) => {
      const r = await (await load()).signAuthEntry(entry, { networkPassphrase: NETWORK, address });
      return { signedAuthEntry: r.signedAuthEntry, signerAddress: r.signerAddress ?? address };
    },
  };
}

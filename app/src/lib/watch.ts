"use client";
/**
 * Talks to the Watch contract on Stellar testnet straight from the browser.
 * Every visitor gets throwaway testnet accounts, kept in this browser only.
 */
import { Buffer } from "buffer";
import { Keypair, Networks, contract, rpc } from "@stellar/stellar-sdk";

if (typeof window !== "undefined") (window as unknown as { Buffer: typeof Buffer }).Buffer ??= Buffer;

export const RPC_URL = "https://soroban-testnet.stellar.org";
export const NETWORK = Networks.TESTNET;
export const WATCH_ID = "CBUBQN5FBCUH7ELDTRFH2VAUIKEDZ5YUXDBNDNXDZMSFZ3NL6ZKLRDNK";
export const NAIRA_ID = "CAKDJ742S3MDZHM7I66GOHRPE7ZFRNMQUNAZEOR6FKONTOVZOHOJDYN4";
export const EXPLORER = "https://stellar.expert/explorer/testnet";
/** tNGN has 2 decimals. */
export const toKobo = (naira: number) => BigInt(Math.round(naira * 100));
export const toNaira = (kobo: bigint | number) => Number(kobo) / 100;

export const ERRORS: Record<number, string> = {
  1: "Not found",
  2: "Those rules are not allowed",
  3: "Checklist problem",
  4: "Every item needs its own photo",
  5: "That amount is not allowed",
  6: "That time is not allowed",
  7: "Someone else is using this right now",
  8: "Not the right moment for that step",
  9: "Refused: it is no longer the guest's watch",
  10: "Too early: the other side still has time",
  11: "That item was marked faulty before the guest arrived",
  12: "That date was not during this guest's watch",
  13: "The mediator must be someone else",
  14: "This cannot be passed on",
  15: "This kind of rental takes no late bills",
  16: "Only the host or guest can do that",
};

export class WatchError extends Error {
  constructor(public code: number | null, message: string) {
    super(message);
  }
}

const rpcServer = () => new rpc.Server(RPC_URL);

export async function fund(publicKey: string) {
  const r = await fetch(`https://friendbot.stellar.org/?addr=${publicKey}`);
  if (!r.ok && r.status !== 400) throw new Error("Testnet faucet is busy, try again");
}

const cache = new Map<string, Promise<contract.Client>>();
function client(id: string, kp: Keypair) {
  const key = id + kp.publicKey();
  if (!cache.has(key)) {
    const signer = contract.basicNodeSigner(kp, NETWORK);
    cache.set(
      key,
      contract.Client.from({ contractId: id, rpcUrl: RPC_URL, networkPassphrase: NETWORK, publicKey: kp.publicKey(), ...signer }),
    );
  }
  return cache.get(key)!;
}

function codeOf(err: unknown): number | null {
  const m = String((err as Error)?.message ?? err).match(/Error\(Contract, #(\d+)\)/);
  return m ? Number(m[1]) : null;
}

type Fn = (args?: Record<string, unknown>) => Promise<contract.AssembledTransaction<unknown>>;

export interface Sent<T> {
  value: T;
  hash: string | null;
}

/** Calls a contract function. Writes are signed by `kp` and sent; reads are only simulated. */
export async function call<T = unknown>(
  id: string,
  kp: Keypair,
  method: string,
  args: Record<string, unknown> = {},
  write = true,
): Promise<Sent<T>> {
  try {
    const c = (await client(id, kp)) as unknown as Record<string, Fn>;
    const tx = await c[method](args);
    const unwrap = (r: unknown): T => {
      const res = r as { isErr?: () => boolean; unwrapErr?: () => { code: number }; unwrap?: () => T };
      if (res && typeof res.isErr === "function") {
        if (res.isErr()) {
          const code = res.unwrapErr!().code;
          throw new WatchError(code, ERRORS[code] ?? `Contract error ${code}`);
        }
        return res.unwrap!();
      }
      return r as T;
    };
    if (!write) return { value: unwrap(tx.result), hash: null };
    unwrap(tx.result); // fail before signing if the simulation already says no
    const sent = await tx.signAndSend({ force: true });
    const hash = sent.sendTransactionResponse?.hash ?? null;
    return { value: unwrap(sent.result), hash };
  } catch (err) {
    if (err instanceof WatchError) throw err;
    const code = codeOf(err);
    throw new WatchError(code, code ? ERRORS[code] ?? `Contract error ${code}` : String((err as Error)?.message ?? err).slice(0, 200));
  }
}

export async function ledgerTime(): Promise<number> {
  const l = await rpcServer().getLatestLedger();
  // getLatestLedger has no close time; ask for the ledger header.
  const ledgers = await rpcServer().getLedgers({ startLedger: l.sequence, pagination: { limit: 1 } });
  return Number(ledgers.ledgers[0]?.ledgerCloseTime ?? Math.floor(Date.now() / 1000));
}

export async function sha256(data: ArrayBuffer): Promise<Buffer> {
  return Buffer.from(await crypto.subtle.digest("SHA-256", data));
}

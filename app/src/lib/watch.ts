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
export const WATCH_ID = "CAUMNQSGVYPZLTX4WULBWWF33PFUJCB7TYHL5EEUJQ4SEDJTVSPSWABY";
/** The vetted mediator list. */
export const REGISTRY_ID = "CCJHK6LNDMQ6BAWP2BGHQ6WLKT3IXVWKTXDLPT7RXYNX3JS5H3KFRDGS";
/** Play dollars (tUSD), anyone can mint. Testnet only. */
export const DOLLAR_ID = "CAM5TJPZDRKEM3BDTDQWOSRM6XIPBX7YXXHZUDNNN4QFYSMHL5P26AXX";
export const EXPLORER = "https://stellar.expert/explorer/testnet";
/** Play dollars have 2 decimals (cents). */
export const toCents = (dollars: number) => BigInt(Math.round(dollars * 100));
export const toDollars = (cents: bigint | number) => Number(cents) / 100;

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

const NAMES = ["", "NotFound", "BadRules", "BadChecklist", "MissingPhotos", "BadAmount", "BadTime", "Busy", "WrongStep",
  "WatchEnded", "TooEarly", "AlreadyFaulty", "NotOnWatch", "MediatorNotNeutral", "CannotPassOn", "NoLateClaims", "NotYours"];
/** The SDK reports a contract error as its code or its enum name, depending on version. */
function errCode(e: unknown): number | null {
  const o = e as { code?: unknown; message?: unknown };
  if (typeof o?.code === "number") return o.code;
  const text = String(o?.message ?? e ?? "");
  const byName = NAMES.findIndex((n) => n && text.includes(n));
  if (byName > 0) return byName;
  const m = text.match(/#(\d+)/) ?? text.match(/^(\d+)$/);
  return m ? Number(m[1]) : null;
}

/** Lets the SDK report a contract error as its number. */
const ERROR_TYPES = Object.fromEntries(Object.keys(ERRORS).map((k) => [Number(k), { message: `Error(Contract, #${k})` }]));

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

/** Anything that can sign for one address: a key kept in this browser, or a real wallet. */
export interface Signer {
  publicKey: string;
  signTransaction: (xdr: string) => Promise<{ signedTxXdr: string; signerAddress?: string }>;
  signAuthEntry?: (entry: string) => Promise<{ signedAuthEntry: string; signerAddress?: string }>;
}

function asSigner(k: Keypair | Signer): Signer {
  if (!(k instanceof Keypair)) return k;
  const s = contract.basicNodeSigner(k, NETWORK);
  return { publicKey: k.publicKey(), signTransaction: (x) => s.signTransaction(x), signAuthEntry: (e) => s.signAuthEntry(e) };
}

const cache = new Map<string, Promise<contract.Client>>();
function client(id: string, k: Keypair | Signer) {
  const sg = asSigner(k);
  const key = id + sg.publicKey + (k instanceof Keypair ? ":key" : ":wallet");
  if (!cache.has(key)) {
    cache.set(
      key,
      contract.Client.from({
        contractId: id, errorTypes: ERROR_TYPES, rpcUrl: RPC_URL, networkPassphrase: NETWORK, publicKey: sg.publicKey,
        signTransaction: sg.signTransaction as never, signAuthEntry: sg.signAuthEntry as never,
      }),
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
  kp: Keypair | Signer,
  method: string,
  args: Record<string, unknown> = {},
  write = true,
): Promise<Sent<T>> {
  try {
    const c = (await client(id, kp)) as unknown as Record<string, Fn>;
    const tx = await c[method](args);
    const simError = () => codeOf((tx as unknown as { simulation?: { error?: string } }).simulation?.error);
    const unwrap = (r: unknown): T => {
      const res = r as { isErr?: () => boolean; unwrapErr?: () => unknown; unwrap?: () => T };
      if (res && typeof res.isErr === "function") {
        if (res.isErr()) {
          const code = simError() ?? errCode(res.unwrapErr!());
          throw new WatchError(code, code ? ERRORS[code] ?? `Contract error ${code}` : "The contract refused this");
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

const readers = new Map<string, Promise<contract.Client>>();
/** Reads a contract without any account, so anyone can view a stay before connecting a wallet. */
export async function read<T = unknown>(id: string, method: string, args: Record<string, unknown> = {}): Promise<T> {
  if (!readers.has(id)) readers.set(id, contract.Client.from({ contractId: id, errorTypes: ERROR_TYPES, rpcUrl: RPC_URL, networkPassphrase: NETWORK }));
  const c = (await readers.get(id)!) as unknown as Record<string, Fn>;
  const tx = await c[method](args);
  const r = tx.result as { isErr?: () => boolean; unwrap?: () => T; unwrapErr?: () => unknown };
  if (r && typeof r.isErr === "function") {
    if (r.isErr()) { const code = errCode(r.unwrapErr!()); throw new WatchError(code, code ? ERRORS[code] ?? `Contract error ${code}` : "Not found"); }
    return r.unwrap!();
  }
  return r as T;
}

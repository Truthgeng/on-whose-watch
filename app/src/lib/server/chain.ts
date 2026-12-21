import "server-only";
import { Buffer } from "buffer";
import { Keypair, Networks, contract } from "@stellar/stellar-sdk";
import { TEMPLATES, type Kind } from "../templates";
import type { Listing } from "./store";

export const RPC_URL = "https://soroban-testnet.stellar.org";
export const WATCH_ID = "CAUMNQSGVYPZLTX4WULBWWF33PFUJCB7TYHL5EEUJQ4SEDJTVSPSWABY";
export const REGISTRY_ID = "CCJHK6LNDMQ6BAWP2BGHQ6WLKT3IXVWKTXDLPT7RXYNX3JS5H3KFRDGS";
export const DOLLAR_ID = "CAM5TJPZDRKEM3BDTDQWOSRM6XIPBX7YXXHZUDNNN4QFYSMHL5P26AXX";
export const USDC_ID = "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA";

/** Testnet keys of the sample caretakers, so sample listings answer booking requests by themselves. */
export function sampleHosts(): Keypair[] {
  return (process.env.SAMPLE_HOST_SECRETS ?? "").split(",").filter(Boolean).map((s) => Keypair.fromSecret(s.trim()));
}

type Fn = (a: Record<string, unknown>) => Promise<contract.AssembledTransaction<unknown>>;
async function client(id: string, kp?: Keypair) {
  return (await contract.Client.from({
    contractId: id, rpcUrl: RPC_URL, networkPassphrase: Networks.TESTNET,
    ...(kp ? { publicKey: kp.publicKey(), ...contract.basicNodeSigner(kp, Networks.TESTNET) } : {}),
  })) as unknown as Record<string, Fn>;
}
const unwrap = <T>(r: unknown): T => {
  const x = r as { isErr?: () => boolean; unwrap?: () => T; unwrapErr?: () => unknown };
  if (x && typeof x.isErr === "function") { if (x.isErr()) throw new Error(`Contract refused: ${JSON.stringify(x.unwrapErr!())}`); return x.unwrap!(); }
  return r as T;
};

export async function read<T>(id: string, method: string, args: Record<string, unknown>): Promise<T> {
  const c = await client(id);
  return unwrap<T>((await c[method](args)).result);
}

async function send<T>(kp: Keypair, method: string, args: Record<string, unknown>, id = WATCH_ID): Promise<T> {
  const c = await client(id, kp);
  const tx = await c[method](args);
  unwrap(tx.result);
  const sent = await tx.signAndSend({ force: true });
  return unwrap<T>(sent.result);
}

/** The example mediator for sample stays (testnet only), if its key is set. */
export function sampleMediator(): Keypair | null {
  const k = process.env.SAMPLE_MEDIATOR_SECRET;
  return k ? Keypair.fromSecret(k) : null;
}

/** The platform key adds someone straight onto the vetted mediator list. */
export async function addMediator(who: string, name: string, note: string) {
  const s = process.env.PLATFORM_SECRET;
  if (!s) throw new Error("PLATFORM_SECRET is not set");
  await send(Keypair.fromSecret(s), "add", { who, name, note }, REGISTRY_ID);
}

/** A vetted mediator's entry on the list, or null if they are not approved. */
export async function vetted(who: string): Promise<{ name: string } | null> {
  try {
    const m = await read<{ name: string; status: number }>(REGISTRY_ID, "get", { who });
    return Number(m.status) === 1 ? { name: m.name } : null;
  } catch { return null; }
}

/** The first approved mediator who is neither the host nor the guest. */
async function vettedMediator(exclude: string[]): Promise<string> {
  const list = await read<{ who: string; status: number }[]>(REGISTRY_ID, "list", {});
  // Prefer the sample mediator whose key we hold, so example stays can show a fully signed agreement.
  const own = sampleMediator()?.publicKey();
  if (own && !exclude.includes(own) && list.some((x) => x.who === own && Number(x.status) === 1)) return own;
  const m = list.find((x) => Number(x.status) === 1 && !exclude.includes(x.who));
  if (!m) throw new Error("No vetted mediator available");
  return m.who;
}

/** A sample caretaker answers a booking request: lists a fresh copy of the place and sends the offer. */
export async function sampleOffer(host: Keypair, l: Listing, guest: string, rentUnits: number, depositUnits: number): Promise<string> {
  const t = TEMPLATES[(l.kind as Kind) in TEMPLATES ? (l.kind as Kind) : "shortlet"];
  const r = t.rules;
  const thing = await send<bigint>(host, "create", {
    host: host.publicKey(), name: l.title, kind: l.kind, items: l.items,
    rules: { ...r, inspect_secs: BigInt(r.inspect_secs), decide_secs: BigInt(r.decide_secs), late_secs: BigInt(r.late_secs) },
  });
  const now = Math.floor(Date.now() / 1000);
  const decimals = l.currency === "usdc" ? 7 : 2;
  const units = (n: number) => BigInt(Math.round(n * 10 ** decimals));
  const stay = await send<bigint>(host, "offer", {
    thing,
    terms: {
      guest, mediator: await vettedMediator([host.publicKey(), guest]), token: l.currency === "usdc" ? USDC_ID : DOLLAR_ID,
      deposit: units(depositUnits), rent: units(rentUnits), check_in: BigInt(now + 60), return_by: BigInt(now + 2 * 3600),
    },
    photos: l.photos.map((h) => Buffer.from(h, "hex")),
  });
  return String(stay);
}

/** Checks an on-chain stay really is this host's offer to this guest. */
export async function stayMatches(stayId: string, host: string, guest: string) {
  const s = await read<{ thing: bigint; terms: { guest: string } }>(WATCH_ID, "get_stay", { stay: BigInt(stayId) });
  const t = await read<{ host: string }>(WATCH_ID, "get_thing", { thing: s.thing });
  return s.terms.guest === guest && t.host === host;
}

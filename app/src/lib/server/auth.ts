import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "crypto";
import { Account, Keypair, Networks, Operation, StrKey, Transaction, TransactionBuilder } from "@stellar/stellar-sdk";

/**
 * Wallet sign-in. The server sends a transaction that can never be submitted (sequence 0, a data
 * entry holding a one-time code). The wallet signs it, which proves who holds the address, and the
 * server returns a short-lived session token. Same idea as Stellar's SEP-10.
 */
const SECRET = process.env.AUTH_SECRET ?? "local-development-only";
const mac = (s: string) => createHmac("sha256", SECRET).update(s).digest("base64url");
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const NAME = "onwhosewatch sign-in";

export function challenge(address: string) {
  if (!StrKey.isValidEd25519PublicKey(address)) throw new Error("Not a Stellar address");
  const nonce = randomBytes(24).toString("base64");
  const exp = Math.floor(Date.now() / 1000) + 300;
  const tx = new TransactionBuilder(new Account(address, "-1"), { fee: "100", networkPassphrase: Networks.TESTNET, timebounds: { minTime: 0, maxTime: exp } })
    .addOperation(Operation.manageData({ name: NAME, value: nonce }))
    .build();
  return { xdr: tx.toXDR(), ticket: [address, exp, nonce, mac(`c|${address}|${exp}|${nonce}`)].join(".") };
}

export function verify(signedXdr: string, ticket: string) {
  const [address, expS, nonce, sig] = ticket.split(".");
  const exp = Number(expS);
  if (!address || !nonce || !sig || !same(sig, mac(`c|${address}|${exp}|${nonce}`))) throw new Error("Bad sign-in ticket");
  if (exp < Date.now() / 1000) throw new Error("Sign-in took too long. Try again.");
  const tx = new Transaction(signedXdr, Networks.TESTNET);
  const op = tx.operations[0];
  if (tx.source !== address || op?.type !== "manageData" || op.name !== NAME || (op.value ? Buffer.from(op.value).toString() : "") !== nonce) throw new Error("This is not the sign-in we sent");
  const kp = Keypair.fromPublicKey(address);
  // A decorated signature is a 4-byte hint, a 4-byte length and the 64-byte signature.
  const raw = (s: { toXDR(): Uint8Array }) => Buffer.from(s.toXDR()).subarray(-64);
  if (!tx.signatures.some((s) => { try { return kp.verify(tx.hash(), raw(s)); } catch { return false; } })) throw new Error("The wallet signature does not match this address");
  const until = Math.floor(Date.now() / 1000) + 12 * 3600;
  return { address, token: [address, until, mac(`t|${address}|${until}`)].join(".") };
}

/** The signed-in address behind a request, or an error to send back. */
export function who(req: Request): string {
  const tok = req.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  const [address, untilS, sig] = tok.split(".");
  if (!address || !sig || !same(sig, mac(`t|${address}|${Number(untilS)}`)) || Number(untilS) < Date.now() / 1000) throw new HttpError(401, "Sign in with your wallet first");
  return address;
}

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
export function fail(e: unknown) {
  const status = e instanceof HttpError ? e.status : 400;
  return Response.json({ error: (e as Error).message ?? String(e) }, { status });
}

import "server-only";
import { Account, Keypair, Networks, Operation, StrKey, Transaction, TransactionBuilder } from "@stellar/stellar-sdk";
import { read, WATCH_ID } from "./chain";
import { saveSignatures, signatures } from "./store";
import { agreementText, fingerprint, SIGN_NAME, type Agreement, type AgreementInput, type Party } from "@/lib/agreement";
import { HttpError } from "./auth";

const hex = (b: unknown) => Buffer.from(b as Uint8Array).toString("hex");

/** Rebuilds the agreement from what the contract holds, with any signatures already given. */
export async function agreement(stayId: string): Promise<Agreement> {
  if (!/^\d+$/.test(stayId)) throw new HttpError(404, "No such stay");
  const stay = BigInt(stayId);
  let s: { thing: bigint; terms: AgreementInput["terms"] };
  try { s = await read(WATCH_ID, "get_stay", { stay }); } catch { throw new HttpError(404, "No such stay"); }
  const t = await read<AgreementInput["thing"] & { host: string }>(WATCH_ID, "get_thing", { thing: s.thing });
  const photos = await read<unknown[]>(WATCH_ID, "get_photos", { stay, phase: 0 }).catch(() => []);
  const text = agreementText({ stayId, contract: WATCH_ID, host: t.host, thing: t, terms: s.terms, photos: photos.map(hex) });
  const hash = await fingerprint(text);
  const saved = await signatures(stayId);
  return {
    stayId, text, hash,
    parties: { caretaker: t.host, guest: s.terms.guest, mediator: s.terms.mediator },
    signatures: saved && saved.hash === hash ? saved.signatures : [],
  };
}

/** A transaction that can never be submitted, holding the agreement's fingerprint, for the wallet to sign. */
export function signingRequest(address: string, stayId: string, hash: string) {
  if (!StrKey.isValidEd25519PublicKey(address)) throw new HttpError(400, "Not a Stellar address");
  return new TransactionBuilder(new Account(address, "-1"), { fee: "100", networkPassphrase: Networks.TESTNET, timebounds: { minTime: 0, maxTime: 0 } })
    .addOperation(Operation.manageData({ name: SIGN_NAME, value: hash }))
    .addOperation(Operation.manageData({ name: "stay", value: stayId }))
    .build().toXDR();
}

/** Checks a signed request: right stay, right fingerprint, signed by the party it claims to be. */
export function checkSignature(xdr: string, a: Agreement): { party: Party; address: string } {
  let tx: Transaction;
  try { tx = new Transaction(xdr, Networks.TESTNET); } catch { throw new HttpError(400, "That is not a signed agreement"); }
  const [op1, op2] = tx.operations;
  const val = (op: typeof op1) => (op?.type === "manageData" && op.value ? Buffer.from(op.value).toString() : "");
  if (op1?.type !== "manageData" || op1.name !== SIGN_NAME || val(op1) !== a.hash || op2?.type !== "manageData" || op2.name !== "stay" || val(op2) !== a.stayId)
    throw new HttpError(400, "This signature is for a different agreement");
  const party = (Object.keys(a.parties) as Party[]).find((p) => a.parties[p] === tx.source);
  if (!party) throw new HttpError(403, "Only the caretaker, guest or mediator of this stay can sign");
  const kp = Keypair.fromPublicKey(tx.source);
  const raw = (s: { toXDR(): Uint8Array }) => Buffer.from(s.toXDR()).subarray(-64);
  if (!tx.signatures.some((s) => { try { return kp.verify(tx.hash(), raw(s)); } catch { return false; } })) throw new HttpError(400, "The wallet signature does not match this account");
  return { party, address: tx.source };
}

/** Signs a stay's agreement with keys we hold for the testnet examples (sample caretaker and mediator). */
export async function signForExamples(stayId: string, keys: Keypair[]) {
  let a = await agreement(stayId);
  for (const kp of keys) {
    if (!Object.values(a.parties).includes(kp.publicKey())) continue;
    const tx = new Transaction(signingRequest(kp.publicKey(), stayId, a.hash), Networks.TESTNET);
    tx.sign(kp);
    const xdr = tx.toXDR();
    const { party, address } = checkSignature(xdr, a);
    a = { ...a, signatures: [...a.signatures.filter((x) => x.party !== party), { party, address, xdr, at: Date.now() }] };
  }
  await saveSignatures({ stayId, hash: a.hash, signatures: a.signatures });
  return a;
}

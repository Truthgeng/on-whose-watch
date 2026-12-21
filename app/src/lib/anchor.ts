"use client";
/**
 * Pay in local money, receive USDC on Stellar, through an anchor (SEP-10 sign-in, SEP-24 hosted deposit).
 * Testnet uses Stellar's test anchor. On mainnet the same calls go to a licensed provider that takes local money by bank transfer.
 */
import { Asset, Horizon, Operation, TransactionBuilder } from "@stellar/stellar-sdk";
import { NETWORK } from "./watch";
import { USDC_ISSUER } from "./token";

export const ANCHOR = "https://testanchor.stellar.org";
const HORIZON = "https://horizon-testnet.stellar.org";
type SignTx = (xdr: string) => Promise<{ signedTxXdr: string }>;

/** A wallet needs a trustline before it can hold USDC. Adds one if missing. */
export async function ensureTrustline(address: string, sign: SignTx): Promise<boolean> {
  const hz = new Horizon.Server(HORIZON);
  const acc = await hz.loadAccount(address);
  if (acc.balances.some((b) => "asset_code" in b && b.asset_code === "USDC" && "asset_issuer" in b && b.asset_issuer === USDC_ISSUER)) return false;
  const tx = new TransactionBuilder(acc, { fee: "1000", networkPassphrase: NETWORK })
    .addOperation(Operation.changeTrust({ asset: new Asset("USDC", USDC_ISSUER) })).setTimeout(180).build();
  const { signedTxXdr } = await sign(tx.toXDR());
  await hz.submitTransaction(TransactionBuilder.fromXDR(signedTxXdr, NETWORK));
  return true;
}

/** SEP-10: the anchor sends a challenge, the wallet signs it, the anchor returns a session token. */
export async function signIn(address: string, sign: SignTx): Promise<string> {
  const ch = await (await fetch(`${ANCHOR}/auth?account=${address}`)).json();
  if (!ch.transaction) throw new Error("The anchor did not send a sign-in challenge");
  const { signedTxXdr } = await sign(ch.transaction);
  const r = await (await fetch(`${ANCHOR}/auth`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ transaction: signedTxXdr }) })).json();
  if (!r.token) throw new Error(r.error ?? "The anchor refused the sign-in");
  return r.token;
}

/** SEP-24: opens the anchor's own payment page. Returns its address and the transaction id to watch. */
export async function startDeposit(jwt: string, address: string, amount: string): Promise<{ url: string; id: string }> {
  const r = await fetch(`${ANCHOR}/sep24/transactions/deposit/interactive`, {
    method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${jwt}` },
    body: JSON.stringify({ asset_code: "USDC", asset_issuer: USDC_ISSUER, account: address, amount }),
  });
  const j = await r.json();
  if (!r.ok || !j.url) throw new Error(j.error ?? "The anchor could not start a deposit");
  return { url: j.url, id: j.id };
}

export async function depositStatus(jwt: string, id: string): Promise<{ status: string; amountOut?: string; message?: string }> {
  const j = await (await fetch(`${ANCHOR}/sep24/transaction?id=${id}`, { headers: { authorization: `Bearer ${jwt}` } })).json();
  return { status: j.transaction?.status ?? "unknown", amountOut: j.transaction?.amount_out, message: j.transaction?.message };
}

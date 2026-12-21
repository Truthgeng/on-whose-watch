"use client";
import { walletSigner } from "./wallet";

export interface Listing {
  id: string; host: string; title: string; area: string; kind: string; unit: string;
  price: number; deposit: number; currency: "usd" | "usdc";
  description: string; items: string[]; photos: string[]; sample: boolean; createdAt: number;
  cover?: string; updatedAt?: number;
  /** Dates already promised to other guests, from the server. */
  taken?: { checkIn: string; checkOut: string }[];
  checks?: { who: string; name: string; note: string; at: number }[];
}
export const checkListing = (address: string, id: string, note: string) => api<Listing>(`/api/listings/${id}/check`, { method: "POST", body: JSON.stringify({ note }) }, address);
export interface BookingRequest {
  id: string; listingId: string; listingTitle: string; host: string; guest: string;
  checkIn: string; checkOut: string; nights: number; rent: number; deposit: number; currency: "usd" | "usdc";
  message: string; status: "pending" | "offered" | "declined"; stayId?: string; note?: string; createdAt: number; updatedAt: number;
}

export const money = (n: number, c: "usd" | "usdc") => (c === "usdc" ? `${n.toLocaleString("en-US", { maximumFractionDigits: 2 })} USDC` : "$" + n.toLocaleString("en-US", { maximumFractionDigits: 2 }));

const KEY = "oww-session";
/** Signs in once per wallet: the wallet signs a challenge that can never be submitted. */
export async function session(address: string): Promise<string> {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    const t: string | undefined = saved[address];
    if (t && Number(t.split(".")[1]) > Date.now() / 1000 + 60) return t;
  } catch {}
  const ch = await (await fetch("/api/auth/challenge", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ address }) })).json();
  if (ch.error) throw new Error(ch.error);
  const { signedTxXdr } = await walletSigner(address).signTransaction(ch.xdr);
  const r = await (await fetch("/api/auth/verify", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ xdr: signedTxXdr, ticket: ch.ticket }) })).json();
  if (r.error) throw new Error(r.error);
  try { const saved = JSON.parse(localStorage.getItem(KEY) ?? "{}"); saved[address] = r.token; localStorage.setItem(KEY, JSON.stringify(saved)); } catch {}
  return r.token;
}

async function api<T>(path: string, init: RequestInit = {}, address?: string): Promise<T> {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (address) headers.authorization = `Bearer ${await session(address)}`;
  const r = await fetch(path, { ...init, headers, cache: "no-store" });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error ?? "Something went wrong");
  return j as T;
}
export const getListings = () => api<Listing[]>("/api/listings");
export const getListing = (id: string) => api<Listing>(`/api/listings/${id}`);
export const createListing = (address: string, body: Partial<Listing>) => api<Listing>("/api/listings", { method: "POST", body: JSON.stringify(body) }, address);
export const updateListing = (address: string, id: string, body: Partial<Listing>) => api<Listing>(`/api/listings/${id}`, { method: "PATCH", body: JSON.stringify(body) }, address);
export const removeListing = (address: string, id: string) => api<{ removed: string }>(`/api/listings/${id}`, { method: "DELETE" }, address);
export const requestBooking = (address: string, body: { listingId: string; checkIn: string; checkOut: string; message: string }) => api<BookingRequest>("/api/requests", { method: "POST", body: JSON.stringify(body) }, address);
export const myRequests = (address: string) => api<BookingRequest[]>("/api/requests", {}, address);
export const answerRequest = (address: string, id: string, body: { status: "offered" | "declined"; stayId?: string; note?: string }) => api<BookingRequest>(`/api/requests/${id}`, { method: "POST", body: JSON.stringify(body) }, address);

/** The stay agreement, rebuilt from the contract, and signing it with the connected wallet. */
export const getAgreement = (stayId: string) => api<import("@/lib/agreement").Agreement>(`/api/agreements/${stayId}`);
export async function signAgreement(address: string, stayId: string) {
  const req = await api<{ xdr: string }>(`/api/agreements/${stayId}`, { method: "POST", body: JSON.stringify({ address }) });
  const { signedTxXdr } = await walletSigner(address).signTransaction(req.xdr);
  return api<import("@/lib/agreement").Agreement>(`/api/agreements/${stayId}`, { method: "POST", body: JSON.stringify({ xdr: signedTxXdr }) });
}
/** Signs the agreement with a key held in this browser (the demo's test accounts). */
export async function signAgreementWithKey(kp: import("@stellar/stellar-sdk").Keypair, stayId: string) {
  const { Transaction, Networks } = await import("@stellar/stellar-sdk");
  const req = await api<{ xdr: string }>(`/api/agreements/${stayId}`, { method: "POST", body: JSON.stringify({ address: kp.publicKey() }) });
  const tx = new Transaction(req.xdr, Networks.TESTNET);
  tx.sign(kp);
  return api<import("@/lib/agreement").Agreement>(`/api/agreements/${stayId}`, { method: "POST", body: JSON.stringify({ xdr: tx.toXDR() }) });
}

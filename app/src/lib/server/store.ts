import "server-only";
import { del, list, put } from "@vercel/blob";

/** Listings and booking requests, kept as small JSON files in Vercel Blob. */
export interface Listing {
  id: string; host: string; title: string; area: string; kind: string; unit: string;
  price: number; deposit: number; currency: "usd" | "usdc";
  description: string; items: string[]; photos: string[]; sample: boolean; createdAt: number;
  /** Optional main photo of the whole place, shown first. */
  cover?: string; updatedAt?: number;
  /** Vetted mediators who visited the place and vouch that the caretaker runs it. */
  checks?: Check[];
}
export interface Check { who: string; name: string; note: string; at: number }
export interface BookingRequest {
  id: string; listingId: string; listingTitle: string; host: string; guest: string;
  checkIn: string; checkOut: string; nights: number; rent: number; deposit: number; currency: "usd" | "usdc";
  message: string; status: "pending" | "offered" | "declined"; stayId?: string; note?: string;
  createdAt: number; updatedAt: number;
}

async function readAll<T>(prefix: string): Promise<T[]> {
  const out: T[] = [];
  let cursor: string | undefined;
  do {
    const r = await list({ prefix, cursor, limit: 1000 });
    // The query string skips any cached copy of a file that has just been rewritten.
    const got = await Promise.all(r.blobs.map((b) => fetch(`${b.url}?v=${new Date(b.uploadedAt).getTime()}`, { cache: "no-store" }).then((x) => x.json()).catch(() => null)));
    out.push(...(got.filter(Boolean) as T[]));
    cursor = r.hasMore ? r.cursor : undefined;
  } while (cursor);
  return out;
}
const write = (path: string, data: unknown) =>
  put(path, JSON.stringify(data), { access: "public", addRandomSuffix: false, allowOverwrite: true, contentType: "application/json", cacheControlMaxAge: 60 });

export const listings = () => readAll<Listing>("listings/");
export const saveListing = (l: Listing) => write(`listings/${l.id}.json`, l);
export async function removeListing(id: string) {
  const r = await list({ prefix: `listings/${id}.json` });
  if (r.blobs.length) await del(r.blobs.map((b) => b.url));
}
export const requests = () => readAll<BookingRequest>("requests/");
export const saveRequest = (r: BookingRequest) => write(`requests/${r.id}.json`, r);
export async function listing(id: string) {
  return (await listings()).find((l) => l.id === id) ?? null;
}
export const newId = () => Math.random().toString(36).slice(2, 10);

/** Signatures on a stay's agreement: one small file per party, so two signers can never overwrite each other. */
export interface SavedSignature { stayId: string; hash: string; sig: import("@/lib/agreement").Signature }
export async function signatures(stayId: string, hash: string) {
  const mine = (await readAll<SavedSignature>(`agreements/${stayId}/`)).filter((x) => x.hash === hash).map((x) => x.sig);
  // Older stays kept every signature in one file.
  const old = (await readAll<{ hash: string; signatures: import("@/lib/agreement").Signature[] }>(`agreements/${stayId}.json`))[0];
  const legacy = old && old.hash === hash ? old.signatures.filter((x) => !mine.some((m) => m.party === x.party)) : [];
  return [...mine, ...legacy];
}
export const saveSignature = (stayId: string, hash: string, sig: import("@/lib/agreement").Signature) =>
  write(`agreements/${stayId}/${sig.party}.json`, { stayId, hash, sig } satisfies SavedSignature);

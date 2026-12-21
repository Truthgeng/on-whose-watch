"use client";
import { WATCH_ID, WatchError, read, toNaira } from "./watch";

export interface HostRecord { clean: number; silent: number; claimed: number; upheld: number }
export interface HostStay { id: number; thing: string; kind: string; step: number; deposit: number; started: number; returned: number; claimed: number }

export async function getRecord(host: string): Promise<HostRecord> {
  const r = await read<Record<string, number>>(WATCH_ID, "get_record", { host });
  return { clean: Number(r.clean), silent: Number(r.silent), claimed: Number(r.claimed), upheld: Number(r.upheld) };
}

/** What the record means in plain words. Returned stays are the ones that reached the end. */
export function summary(r: HostRecord) {
  const returned = r.clean + r.silent + r.claimed;
  const rejected = r.claimed - r.upheld;
  return { returned, rejected, fair: returned > 0 && rejected === 0 };
}

interface RawStay { thing: bigint; terms: { deposit: bigint }; step: number; started_at: bigint; returned_at: bigint; claims: { amount: bigint }[] }
interface RawThing { host: string; name: string; kind: string }

/**
 * Lists a host's stays by walking stay numbers in batches until a batch is empty.
 * The contract has no per-host index; fine on testnet, and an indexer would do this in production.
 */
export async function findStays(host: string, max = 300): Promise<HostStay[]> {
  const out: HostStay[] = [];
  const things = new Map<string, Promise<RawThing | null>>();
  const thing = (id: bigint) => {
    const k = String(id);
    if (!things.has(k)) things.set(k, read<RawThing>(WATCH_ID, "get_thing", { thing: id }).catch(() => null));
    return things.get(k)!;
  };
  for (let start = 1; start <= max; start += 12) {
    const ids = Array.from({ length: 12 }, (_, i) => start + i);
    const got = await Promise.all(ids.map((id) => read<RawStay>(WATCH_ID, "get_stay", { stay: BigInt(id) }).catch((e) => (e instanceof WatchError && e.code === 1 ? null : undefined))));
    if (got.every((g) => g === null)) break;
    await Promise.all(got.map(async (s, i) => {
      if (!s) return;
      const t = await thing(s.thing);
      if (!t || t.host !== host) return;
      out.push({ id: ids[i], thing: t.name, kind: t.kind, step: Number(s.step), deposit: toNaira(s.terms.deposit), started: Number(s.started_at), returned: Number(s.returned_at), claimed: s.claims.reduce((a, c) => a + toNaira(c.amount), 0) });
    }));
  }
  return out.sort((a, b) => b.id - a.id);
}

"use client";
import { WATCH_ID, WatchError, read } from "./watch";
import { tokenOf } from "./token";

export interface HostRecord { clean: number; silent: number; claimed: number; upheld: number; cancelled: number; refused: number }
export interface HostStay { id: number; thing: string; kind: string; step: number; deposit: number; started: number; returned: number; claimed: number; fmt: (n: number) => string }

export async function getRecord(host: string): Promise<HostRecord> {
  const r = await read<Record<string, number>>(WATCH_ID, "get_record", { host });
  return { clean: Number(r.clean), silent: Number(r.silent), claimed: Number(r.claimed), upheld: Number(r.upheld), cancelled: Number(r.cancelled ?? 0), refused: Number(r.refused ?? 0) };
}

/** What the record means in plain words. Returned stays are the ones that reached the end. */
export function summary(r: HostRecord) {
  const returned = r.clean + r.silent + r.claimed;
  const rejected = r.claimed - r.upheld;
  return { returned, rejected, cancelled: r.cancelled, refused: r.refused, fair: returned > 0 && rejected === 0 && r.cancelled === 0 && r.refused === 0 };
}

interface RawStay { thing: bigint; terms: { deposit: bigint; token: string }; step: number; started_at: bigint; returned_at: bigint; claims: { amount: bigint }[] }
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
      const tk = tokenOf(s.terms.token);
      out.push({ id: ids[i], thing: t.name, kind: t.kind, step: Number(s.step), deposit: tk.from(s.terms.deposit), started: Number(s.started_at), returned: Number(s.returned_at), claimed: s.claims.reduce((a, c) => a + tk.from(c.amount), 0), fmt: tk.fmt });
    }));
  }
  return out.sort((a, b) => b.id - a.id);
}

interface AnyStay { id: number; guest: string; mediator: string; step: number; claims: number }
let all: Promise<AnyStay[]> | null = null;
/** Every stay on the contract, read once per page. Used for guest and mediator history. */
export function allStays(max = 300): Promise<AnyStay[]> {
  all ??= (async () => {
    const out: AnyStay[] = [];
    for (let start = 1; start <= max; start += 12) {
      const ids = Array.from({ length: 12 }, (_, i) => start + i);
      const got = await Promise.all(ids.map((id) => read<RawStay & { terms: { guest: string; mediator: string; token: string; deposit: bigint } }>(WATCH_ID, "get_stay", { stay: BigInt(id) }).catch(() => null)));
      if (got.every((g) => g === null)) break;
      got.forEach((s, i) => { if (s) out.push({ id: ids[i], guest: s.terms.guest, mediator: s.terms.mediator, step: Number(s.step), claims: s.claims.length }); });
    }
    return out;
  })();
  return all;
}

/** Past stays where this wallet was the guest: how many, and how many had a claim against them. */
export async function guestHistory(addr: string, exceptStay?: number) {
  const s = (await allStays()).filter((x) => x.guest === addr && x.id !== exceptStay);
  return { stays: s.length, withClaims: s.filter((x) => x.claims > 0).length };
}
export async function mediatorHistory(addr: string, exceptStay?: number) {
  return (await allStays()).filter((x) => x.mediator === addr && x.id !== exceptStay).length;
}

export interface MediatorInfo { who: string; name: string; note: string; status: number; since: number }
/** The vetted mediator list from the registry contract. status: 0 pending, 1 approved, 2 removed. */
export async function mediators(): Promise<MediatorInfo[]> {
  const { REGISTRY_ID } = await import("./watch");
  const list = await read<MediatorInfo[]>(REGISTRY_ID, "list");
  return list.map((m) => ({ ...m, status: Number(m.status), since: Number(m.since) }));
}

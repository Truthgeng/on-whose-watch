import "server-only";
import { requests, type BookingRequest } from "./store";
import { read, WATCH_ID } from "./chain";

export interface Range { checkIn: string; checkOut: string }

const CANCELLED = 7;
/** Two date ranges clash when one starts before the other ends. Check-out day is free for the next guest. */
export const clash = (a: Range, b: Range) => a.checkIn < b.checkOut && b.checkIn < a.checkOut;

/**
 * Dates already promised to a guest: requests the caretaker answered with an offer, unless that
 * offer was cancelled on-chain. Past stays are left out.
 */
export async function taken(listingId: string, except?: string): Promise<Range[]> {
  const today = new Date().toISOString().slice(0, 10);
  const offered = (await requests()).filter((r: BookingRequest) =>
    r.listingId === listingId && r.status === "offered" && r.stayId && r.id !== except && r.checkOut > today);
  const live = await Promise.all(offered.map(async (r) => {
    try {
      const s = await read<{ step: number | { tag?: string } }>(WATCH_ID, "get_stay", { stay: BigInt(r.stayId!) });
      return Number(s.step) === CANCELLED ? null : r;
    } catch { return r; }
  }));
  return live.filter((r): r is BookingRequest => !!r).map(({ checkIn, checkOut }) => ({ checkIn, checkOut }))
    .sort((a, b) => a.checkIn.localeCompare(b.checkIn));
}

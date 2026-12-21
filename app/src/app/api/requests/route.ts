import { who, fail, HttpError } from "@/lib/server/auth";
import { listing, requests, saveRequest, newId, type BookingRequest } from "@/lib/server/store";
import { sampleHosts, sampleMediator, sampleOffer } from "@/lib/server/chain";
import { signForExamples } from "@/lib/server/agreement";
import { taken, clash } from "@/lib/server/availability";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Requests where the signed-in wallet is the guest or the host. */
export async function GET(req: Request) {
  try {
    const me = who(req);
    const all = await requests();
    return Response.json(all.filter((r) => r.guest === me || r.host === me).sort((a, b) => b.createdAt - a.createdAt));
  } catch (e) { return fail(e); }
}

const day = (s: string) => { const d = new Date(`${s}T00:00:00Z`); if (isNaN(+d)) throw new HttpError(400, "Pick your dates"); return d; };

/** A guest asks to book. Sample caretakers answer at once with an on-chain offer. */
export async function POST(req: Request) {
  try {
    const guest = who(req);
    const b = await req.json();
    const l = await listing(String(b.listingId));
    if (!l) throw new HttpError(404, "No such listing");
    if (l.host === guest) throw new HttpError(400, "You cannot book your own place");
    const ci = day(b.checkIn);
    // An event hall is booked for one day: the check-out is the next morning.
    const co = l.unit === "event" ? new Date(+ci + 86_400_000) : day(b.checkOut);
    const nights = Math.round((+co - +ci) / 86_400_000);
    if (nights < 1 || nights > 60) throw new HttpError(400, `Pick between 1 and 60 ${l.unit}s`);
    if (+ci < +day(new Date().toISOString().slice(0, 10))) throw new HttpError(400, "Pick a date from today on");
    const range = { checkIn: ci.toISOString().slice(0, 10), checkOut: co.toISOString().slice(0, 10) };
    const busy = (await taken(l.id)).find((t) => clash(t, range));
    if (busy) throw new HttpError(409, `Those dates are already booked (${busy.checkIn} to ${busy.checkOut}). Pick other dates.`);
    const open = (await requests()).find((r) => r.listingId === l.id && r.guest === guest && r.status === "pending");
    if (open) throw new HttpError(400, "You already have a request waiting for this place");
    const r: BookingRequest = {
      id: newId(), listingId: l.id, listingTitle: l.title, host: l.host, guest,
      checkIn: range.checkIn, checkOut: range.checkOut, nights, rent: +(l.price * nights).toFixed(2), deposit: l.deposit, currency: l.currency,
      message: String(b.message ?? "").slice(0, 500), status: "pending", createdAt: Date.now(), updatedAt: Date.now(),
    };
    const bot = l.sample ? sampleHosts().find((k) => k.publicKey() === l.host) : undefined;
    if (bot) {
      r.stayId = await sampleOffer(bot, l, guest, r.rent, r.deposit);
      const med = sampleMediator();
      await signForExamples(r.stayId, med ? [bot, med] : [bot]).catch((e) => console.warn("agreement signing", e));
      r.status = "offered";
      r.note = "Example caretaker: answered automatically, with quick test timers. Check-in opens about a minute after the offer.";
    }
    await saveRequest(r);
    return Response.json(r);
  } catch (e) { return fail(e); }
}

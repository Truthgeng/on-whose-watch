import { who, fail, HttpError } from "@/lib/server/auth";
import { requests, saveRequest } from "@/lib/server/store";
import { stayMatches } from "@/lib/server/chain";
import { taken, clash } from "@/lib/server/availability";

/** The host answers a request: links the on-chain offer they made, or declines. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const me = who(req);
    const { id } = await ctx.params;
    const r = (await requests()).find((x) => x.id === id);
    if (!r) throw new HttpError(404, "No such request");
    if (r.host !== me) throw new HttpError(403, "Only the caretaker can answer this request");
    const b = await req.json();
    if (b.status === "offered") {
      const busy = (await taken(r.listingId, r.id)).find((t) => clash(t, r));
      if (busy) throw new HttpError(409, `You already offered ${busy.checkIn} to ${busy.checkOut} to another guest. Cancel that offer first, or decline this request.`);
      if (!(await stayMatches(String(b.stayId), r.host, r.guest))) throw new HttpError(400, "That stay is not your offer to this guest");
      r.status = "offered"; r.stayId = String(b.stayId);
    } else if (b.status === "declined") {
      r.status = "declined"; r.note = String(b.note ?? "").slice(0, 300);
    } else throw new HttpError(400, "Unknown answer");
    r.updatedAt = Date.now();
    await saveRequest(r);
    return Response.json(r);
  } catch (e) { return fail(e); }
}

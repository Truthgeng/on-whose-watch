import { who, fail, HttpError } from "@/lib/server/auth";
import { listing, saveListing } from "@/lib/server/store";
import { vetted } from "@/lib/server/chain";

export const dynamic = "force-dynamic";

/**
 * A vetted mediator records that they visited the place and that the caretaker runs it.
 * Only wallets approved on the on-chain mediator list can do this, and never for their own listing.
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const me = who(req);
    const l = await listing((await ctx.params).id);
    if (!l) throw new HttpError(404, "No such listing");
    if (l.host === me) throw new HttpError(400, "A caretaker cannot check their own place");
    const m = await vetted(me);
    if (!m) throw new HttpError(403, "Only mediators on the vetted list can check a place in person");
    const note = String((await req.json()).note ?? "").trim().slice(0, 400);
    if (note.length < 20) throw new HttpError(400, "Say what you checked, in at least a sentence");
    l.checks = [...(l.checks ?? []).filter((c) => c.who !== me), { who: me, name: m.name, note, at: Date.now() }];
    await saveListing(l);
    return Response.json(l);
  } catch (e) { return fail(e); }
}

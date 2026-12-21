import { who, fail, HttpError } from "@/lib/server/auth";
import { listing, saveListing, removeListing } from "@/lib/server/store";
import { taken } from "@/lib/server/availability";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };
const hash = (h: unknown) => typeof h === "string" && /^[0-9a-f]{64}$/.test(h);

export async function GET(_req: Request, ctx: Ctx) {
  try {
    const l = await listing((await ctx.params).id);
    return l ? Response.json({ ...l, taken: await taken(l.id) }) : Response.json({ error: "No such listing" }, { status: 404 });
  } catch (e) { return fail(e); }
}

/** The caretaker who owns a listing changes its details or photos. The link stays the same. */
export async function PATCH(req: Request, ctx: Ctx) {
  try {
    const me = who(req);
    const l = await listing((await ctx.params).id);
    if (!l) throw new HttpError(404, "No such listing");
    if (l.host !== me) throw new HttpError(403, "Only the caretaker who listed this place can change it");
    const b = await req.json();
    const str = (v: unknown, max: number, name: string) => { const s = String(v).trim(); if (!s || s.length > max) throw new HttpError(400, `${name} is required (up to ${max} characters)`); return s; };
    if (b.title !== undefined) l.title = str(b.title, 80, "Title");
    if (b.area !== undefined) l.area = str(b.area, 60, "Area");
    if (b.description !== undefined) l.description = String(b.description).slice(0, 1200);
    for (const k of ["price", "deposit"] as const) if (b[k] !== undefined) {
      const n = Number(b[k]); if (!(n > 0) || n > 10_000) throw new HttpError(400, "Price and deposit must be between 1 and 10,000"); l[k] = n;
    }
    if (b.photos !== undefined) {
      if (!Array.isArray(b.photos) || b.photos.length !== l.items.length || !b.photos.every(hash)) throw new HttpError(400, "Add a photo of every item");
      l.photos = b.photos;
    }
    if (b.cover !== undefined) l.cover = hash(b.cover) ? b.cover : undefined;
    l.updatedAt = Date.now();
    await saveListing(l);
    return Response.json(l);
  } catch (e) { return fail(e); }
}

/** The caretaker takes a listing down. Stays already offered on-chain are not affected. */
export async function DELETE(req: Request, ctx: Ctx) {
  try {
    const me = who(req);
    const l = await listing((await ctx.params).id);
    if (!l) throw new HttpError(404, "No such listing");
    if (l.host !== me) throw new HttpError(403, "Only the caretaker who listed this place can remove it");
    await removeListing(l.id);
    return Response.json({ removed: l.id });
  } catch (e) { return fail(e); }
}

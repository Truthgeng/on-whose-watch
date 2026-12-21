import { who, fail, HttpError } from "@/lib/server/auth";
import { listings, saveListing, newId, type Listing } from "@/lib/server/store";
import { sampleHosts } from "@/lib/server/chain";
import { TEMPLATES, isLive, NEXT_NOTE, type Kind } from "@/lib/templates";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const all = await listings();
    return Response.json(all.sort((a, b) => Number(a.sample) - Number(b.sample) || b.createdAt - a.createdAt));
  } catch (e) { return fail(e); }
}

const text = (v: unknown, max: number, name: string) => {
  const s = String(v ?? "").trim();
  if (!s || s.length > max) throw new HttpError(400, `${name} is required (up to ${max} characters)`);
  return s;
};

/** A caretaker lists a place. The listing belongs to the signed-in wallet. */
export async function POST(req: Request) {
  try {
    const host = who(req);
    const b = await req.json();
    const kind = (b.kind in TEMPLATES ? b.kind : "shortlet") as Kind;
    if (!isLive(kind)) throw new HttpError(400, `Only shortlets can be listed for now. ${NEXT_NOTE}`);
    const t = TEMPLATES[kind];
    const photos: string[] = Array.isArray(b.photos) ? b.photos : [];
    if (photos.length !== t.items.length || !photos.every((h) => /^[0-9a-f]{64}$/.test(h))) throw new HttpError(400, "Add a photo of every item");
    const cover = typeof b.cover === "string" && /^[0-9a-f]{64}$/.test(b.cover) ? b.cover : undefined;
    const currency = b.currency === "usdc" ? "usdc" : "usd";
    const price = Number(b.price), deposit = Number(b.deposit);
    if (!(price > 0) || !(deposit > 0) || price > 10_000 || deposit > 10_000) throw new HttpError(400, "Price and deposit must be between 1 and 10,000");
    const l: Listing = {
      id: newId(), host, kind, unit: t.unit, currency, price, deposit, items: t.items, photos, cover,
      title: text(b.title, 80, "Title"), area: text(b.area, 60, "Area"), description: String(b.description ?? "").slice(0, 1200),
      sample: sampleHosts().some((k) => k.publicKey() === host), createdAt: Date.now(),
    };
    await saveListing(l);
    return Response.json(l);
  } catch (e) { return fail(e); }
}

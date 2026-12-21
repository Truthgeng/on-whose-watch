import { put } from "@vercel/blob";
import { createHash } from "crypto";
import { fail } from "@/lib/server/auth";
import { listings, saveListing, type Listing } from "@/lib/server/store";
import { sampleHosts } from "@/lib/server/chain";
import { EXAMPLES } from "@/lib/examples";
import { TEMPLATES } from "@/lib/templates";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Writes the example listings in lib/examples.ts as the test caretakers. It only ever sets those
 * listings to what the code says, so running it twice changes nothing.
 */
export async function POST(req: Request) {
  try {
    const hosts = sampleHosts();
    const have = new Map((await listings()).map((l) => [l.id, l]));
    const photoCache = new Map<string, string>();
    const photo = async (file: string) => {
      if (/^[0-9a-f]{64}$/.test(file)) return file; // already stored, such as a generated photo
      if (photoCache.has(file)) return photoCache.get(file)!;
      const r = await fetch(new URL(`/examples/${file}`, req.url), { cache: "no-store" });
      if (!r.ok) throw new Error(`Missing example photo ${file}`);
      const body = Buffer.from(await r.arrayBuffer());
      const hash = createHash("sha256").update(body).digest("hex");
      await put(`photos/${hash}.jpg`, body, { access: "public", addRandomSuffix: false, allowOverwrite: true, contentType: "image/jpeg" });
      photoCache.set(file, hash);
      return hash;
    };
    const done: string[] = [];
    for (const x of EXAMPLES) {
      const host = hosts[x.slot];
      if (!host) throw new Error("Test caretaker keys are not set");
      const t = TEMPLATES[x.kind];
      if (x.photos.length !== t.items.length) throw new Error(`${x.id} needs ${t.items.length} photos`);
      const old = have.get(x.id);
      const l: Listing = {
        id: x.id, host: host.publicKey(), kind: x.kind, unit: t.unit, currency: x.currency, price: x.price, deposit: x.deposit,
        items: t.items, photos: await Promise.all(x.photos.map(photo)), cover: x.cover ? await photo(x.cover) : undefined,
        title: x.title, area: x.area, description: x.description, sample: true,
        createdAt: old?.createdAt ?? Date.now(), updatedAt: Date.now(), checks: old?.checks,
      };
      await saveListing(l);
      done.push(x.id);
    }
    return Response.json({ updated: done });
  } catch (e) { return fail(e); }
}

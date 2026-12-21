import { generateImage } from "ai";
import { put } from "@vercel/blob";
import sharp from "sharp";
import { createHash } from "crypto";
import { EXAMPLE_PHOTOS, photoPrompt } from "@/lib/examplePhotos";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Makes realistic photos for one example listing through Vercel AI Gateway and stores them under
 * their fingerprint. Costs money, so it needs GEN_SECRET. Returns the hashes to put in lib/examples.ts.
 */
export async function POST(req: Request) {
  const secret = process.env.GEN_SECRET;
  if (!secret || req.headers.get("x-gen-secret") !== secret) return Response.json({ error: "Not allowed" }, { status: 403 });
  const id = new URL(req.url).searchParams.get("id") ?? "";
  const ex = EXAMPLE_PHOTOS[id];
  if (!ex) return Response.json({ error: "No such example" }, { status: 404 });
  const only = new URL(req.url).searchParams.get("only"); // "cover" or an item index, to redo one shot
  const shots = [ex.cover, ...ex.items].map((s, i) => ({ s, i })).filter(({ i }) => only === null || (only === "cover" ? i === 0 : i === Number(only) + 1));
  try {
    const out = await Promise.all(shots.map(async ({ s, i }) => {
      const { images } = await generateImage({ model: new URL(req.url).searchParams.get("model") ?? process.env.GEN_MODEL ?? "bfl/flux-3.1-image", prompt: photoPrompt(id, s), aspectRatio: "4:3" });
      const jpg = await sharp(Buffer.from(images[0].uint8Array)).resize({ width: 1200, withoutEnlargement: true }).jpeg({ quality: 82 }).toBuffer();
      const hash = createHash("sha256").update(jpg).digest("hex");
      await put(`photos/${hash}.jpg`, jpg, { access: "public", addRandomSuffix: false, allowOverwrite: true, contentType: "image/jpeg" });
      return { shot: i === 0 ? "cover" : i - 1, hash };
    }));
    return Response.json({ id, photos: out });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}

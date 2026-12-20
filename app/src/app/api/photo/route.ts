import { put } from "@vercel/blob";
import { createHash } from "crypto";

/** Stores a photo under its own SHA-256, the same fingerprint that goes on-chain. */
export async function POST(req: Request) {
  const body = Buffer.from(await req.arrayBuffer());
  if (body.length === 0 || body.length > 2_000_000) return Response.json({ error: "Photo must be under 2 MB" }, { status: 400 });
  if (body[0] !== 0xff || body[1] !== 0xd8) return Response.json({ error: "Only JPEG photos" }, { status: 400 });
  const hash = createHash("sha256").update(body).digest("hex");
  const b = await put(`photos/${hash}.jpg`, body, { access: "public", addRandomSuffix: false, allowOverwrite: true, contentType: "image/jpeg" });
  return Response.json({ hash, url: b.url });
}

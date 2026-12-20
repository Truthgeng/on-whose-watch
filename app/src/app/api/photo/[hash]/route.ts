import { head } from "@vercel/blob";

export async function GET(_req: Request, ctx: { params: Promise<{ hash: string }> }) {
  const { hash } = await ctx.params;
  if (!/^[0-9a-f]{64}$/.test(hash)) return new Response("Bad fingerprint", { status: 400 });
  try {
    const b = await head(`photos/${hash}.jpg`);
    return new Response(null, { status: 302, headers: { location: b.url, "cache-control": "public, max-age=31536000, immutable" } });
  } catch {
    return new Response("No photo with this fingerprint", { status: 404 });
  }
}

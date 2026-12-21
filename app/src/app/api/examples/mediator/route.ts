import { addMediator } from "@/lib/server/chain";

export const dynamic = "force-dynamic";

/** Adds a sample mediator to the vetted list with the platform key. Guarded by GEN_SECRET. */
export async function POST(req: Request) {
  const secret = process.env.GEN_SECRET;
  if (!secret || req.headers.get("x-gen-secret") !== secret) return Response.json({ error: "Not allowed" }, { status: 403 });
  const b = await req.json();
  try { await addMediator(String(b.who), String(b.name), String(b.note)); return Response.json({ added: b.who }); }
  catch (e) { return Response.json({ error: (e as Error).message }, { status: 500 }); }
}

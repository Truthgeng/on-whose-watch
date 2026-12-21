import { verify, fail } from "@/lib/server/auth";
export async function POST(req: Request) {
  try { const b = await req.json(); return Response.json(verify(b.xdr, b.ticket)); } catch (e) { return fail(e); }
}

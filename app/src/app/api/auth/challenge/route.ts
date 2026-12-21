import { challenge, fail } from "@/lib/server/auth";
export async function POST(req: Request) {
  try { return Response.json(challenge((await req.json()).address)); } catch (e) { return fail(e); }
}

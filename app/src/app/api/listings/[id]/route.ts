import { fail } from "@/lib/server/auth";
import { listing } from "@/lib/server/store";
export const dynamic = "force-dynamic";
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const l = await listing((await ctx.params).id);
    return l ? Response.json(l) : Response.json({ error: "No such listing" }, { status: 404 });
  } catch (e) { return fail(e); }
}

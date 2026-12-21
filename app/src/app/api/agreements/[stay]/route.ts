import { agreement, checkSignature, signingRequest } from "@/lib/server/agreement";
import { saveSignature } from "@/lib/server/store";
import { fail, HttpError } from "@/lib/server/auth";

type Ctx = { params: Promise<{ stay: string }> };

/** The agreement for a stay, rebuilt from the contract, with its signatures. */
export async function GET(_req: Request, { params }: Ctx) {
  try { return Response.json(await agreement((await params).stay)); } catch (e) { return fail(e); }
}

/** { address } returns a request for the wallet to sign. { xdr } stores a signed one. */
export async function POST(req: Request, { params }: Ctx) {
  try {
    const { stay } = await params;
    const body = await req.json();
    const a = await agreement(stay);
    if (body.address) {
      if (!Object.values(a.parties).includes(body.address)) throw new HttpError(403, "Only the caretaker, guest or mediator of this stay can sign");
      return Response.json({ xdr: signingRequest(body.address, stay, a.hash), hash: a.hash });
    }
    const { party, address } = checkSignature(String(body.xdr ?? ""), a);
    const sig = { party, address, xdr: String(body.xdr), at: Date.now() };
    await saveSignature(stay, a.hash, sig);
    return Response.json({ ...a, signatures: [...a.signatures.filter((s) => s.party !== party), sig] });
  } catch (e) { return fail(e); }
}

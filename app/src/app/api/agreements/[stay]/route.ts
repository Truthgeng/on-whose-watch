import { agreement, checkSignature, signingRequest } from "@/lib/server/agreement";
import { saveSignatures } from "@/lib/server/store";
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
    const rest = a.signatures.filter((s) => s.party !== party);
    const signatures = [...rest, { party, address, xdr: body.xdr, at: Date.now() }];
    await saveSignatures({ stayId: stay, hash: a.hash, signatures });
    return Response.json({ ...a, signatures });
  } catch (e) { return fail(e); }
}

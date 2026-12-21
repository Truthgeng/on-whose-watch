import { Account, Address, Contract, Networks, TransactionBuilder, rpc, scValToNative, StrKey } from "@stellar/stellar-sdk";

const RPC = "https://soroban-testnet.stellar.org";
const WATCH = "CAUMNQSGVYPZLTX4WULBWWF33PFUJCB7TYHL5EEUJQ4SEDJTVSPSWABY";
const NULL = "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF";

async function record(host: string) {
  const tx = new TransactionBuilder(new Account(NULL, "0"), { fee: "100", networkPassphrase: Networks.TESTNET })
    .addOperation(new Contract(WATCH).call("get_record", new Address(host).toScVal())).setTimeout(30).build();
  const sim = await new rpc.Server(RPC).simulateTransaction(tx);
  if (!rpc.Api.isSimulationSuccess(sim) || !sim.result) throw new Error("read failed");
  const r = scValToNative(sim.result.retval) as Record<string, number>;
  return { clean: Number(r.clean), silent: Number(r.silent), claimed: Number(r.claimed), upheld: Number(r.upheld), cancelled: Number(r.cancelled ?? 0), refused: Number(r.refused ?? 0) };
}

const esc = (s: string) => s.replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c]!);

/** A small SVG badge with the host's record, for listings and link pages. */
export async function GET(_req: Request, ctx: { params: Promise<{ address: string }> }) {
  const { address } = await ctx.params;
  if (!StrKey.isValidEd25519PublicKey(address)) return new Response("Not a Stellar address", { status: 400 });
  let text = "No finished stays yet", colour = "#8a8eb0";
  try {
    const r = await record(address);
    const returned = r.clean + r.silent + r.claimed, rejected = r.claimed - r.upheld;
    if (returned > 0) {
      const warn = [rejected && `${rejected} rejected claim${rejected === 1 ? "" : "s"}`, r.cancelled && `${r.cancelled} cancelled`, r.refused && `${r.refused} refused`].filter(Boolean);
      text = `${returned} stay${returned === 1 ? "" : "s"}, ${warn.length ? warn.join(", ") : "no rejected claims"}`;
      colour = warn.length ? "#ffd23f" : "#1fd89a";
    }
  } catch { text = "Record unavailable"; }
  const w = 170 + text.length * 7.2;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="40" viewBox="0 0 ${w} 40" role="img" aria-label="On Whose Watch: ${esc(text)}">
<rect width="${w}" height="40" rx="20" fill="#2338ff"/>
<g transform="translate(12 8) scale(.75)"><path d="M6 4h14l6 6v18H6z" fill="#FFD23F" stroke="#0E1240" stroke-width="2.2" stroke-linejoin="round"/><circle cx="16" cy="11" r="2.6" fill="#0E1240"/><path d="M11 19h10M11 23h7" stroke="#0E1240" stroke-width="2.2" stroke-linecap="round"/></g>
<text x="42" y="25" font-family="Helvetica, Arial, sans-serif" font-size="13" font-weight="700" fill="#fff">On Whose Watch</text>
<circle cx="160" cy="20" r="5" fill="${colour}"/>
<text x="172" y="25" font-family="Helvetica, Arial, sans-serif" font-size="13" fill="#fff">${esc(text)}</text>
</svg>`;
  return new Response(svg, { headers: { "content-type": "image/svg+xml", "cache-control": "public, max-age=120, s-maxage=120" } });
}

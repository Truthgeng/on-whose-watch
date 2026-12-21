/** The two deposit currencies a stay can use on testnet. */
export const USDC_ID = "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA"; // Circle's testnet USDC, as a Stellar asset contract
export const USDC_ISSUER = "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5";
const DOLLAR = "CAM5TJPZDRKEM3BDTDQWOSRM6XIPBX7YXXHZUDNNN4QFYSMHL5P26AXX";

export interface Token { id: string; name: string; decimals: number; fmt: (n: number) => string; to: (n: number) => bigint; from: (b: bigint | number) => number; usdc: boolean }

function make(id: string, name: string, decimals: number, fmt: (n: number) => string): Token {
  const p = 10 ** decimals;
  return { id, name, decimals, fmt, usdc: id === USDC_ID, to: (n) => BigInt(Math.round(n * p)), from: (b) => Number(b) / p };
}

export const TOKENS: Record<string, Token> = {
  [DOLLAR]: make(DOLLAR, "play dollars", 2, (n) => "$" + n.toLocaleString("en-US", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })),
  [USDC_ID]: make(USDC_ID, "USDC", 7, (n) => n.toLocaleString("en-US", { maximumFractionDigits: 2 }) + " USDC"),
};
export const DOLLAR_TOKEN = DOLLAR;
export const tokenOf = (id: string): Token => TOKENS[id] ?? TOKENS[DOLLAR];

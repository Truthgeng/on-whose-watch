/** The two deposit currencies a stay can use on testnet. */
export const USDC_ID = "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA"; // Circle's testnet USDC, as a Stellar asset contract
export const USDC_ISSUER = "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5";
const NAIRA = "CAKDJ742S3MDZHM7I66GOHRPE7ZFRNMQUNAZEOR6FKONTOVZOHOJDYN4";

export interface Token { id: string; name: string; decimals: number; fmt: (n: number) => string; to: (n: number) => bigint; from: (b: bigint | number) => number; usdc: boolean }

function make(id: string, name: string, decimals: number, fmt: (n: number) => string): Token {
  const p = 10 ** decimals;
  return { id, name, decimals, fmt, usdc: id === USDC_ID, to: (n) => BigInt(Math.round(n * p)), from: (b) => Number(b) / p };
}

export const TOKENS: Record<string, Token> = {
  [NAIRA]: make(NAIRA, "test naira", 2, (n) => "₦" + n.toLocaleString("en-NG", { maximumFractionDigits: 2 })),
  [USDC_ID]: make(USDC_ID, "test USDC", 7, (n) => n.toLocaleString("en-US", { maximumFractionDigits: 2 }) + " USDC"),
};
export const tokenOf = (id: string): Token => TOKENS[id] ?? TOKENS[NAIRA];

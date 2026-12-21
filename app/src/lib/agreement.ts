/**
 * The stay agreement: the on-chain terms of one stay written out in plain language, so a person
 * (or a court) can read what both sides agreed to. The text is built only from what the contract
 * holds, so anyone can rebuild it and check its fingerprint. Guest, caretaker and mediator each
 * sign the fingerprint with the same wallet they use on the contract.
 */
import { tokenOf } from "./token";

export const AGREEMENT_VERSION = 1;
export const SIGN_NAME = "onwhosewatch agreement";
export type Party = "caretaker" | "guest" | "mediator";

export interface AgreementInput {
  stayId: string;
  contract: string;
  host: string;
  thing: {
    name: string;
    kind: string;
    items: string[];
    rules: { inspect_secs: bigint | number; decide_secs: bigint | number; late_secs: bigint | number; late_hold_bps: number; can_pass: boolean };
  };
  terms: { guest: string; mediator: string; token: string; deposit: bigint | number; rent: bigint | number; check_in: bigint | number; return_by: bigint | number };
  photos: string[];
}

export interface Signature { party: Party; address: string; xdr: string; at: number }
export interface Agreement { stayId: string; text: string; hash: string; parties: Record<Party, string>; signatures: Signature[] }

const span = (secs: bigint | number) => {
  const s = Number(secs);
  if (s % 86400 === 0) return `${s / 86400} ${s === 86400 ? "day" : "days"}`;
  if (s % 3600 === 0) return `${s / 3600} ${s === 3600 ? "hour" : "hours"}`;
  if (s % 60 === 0) return `${s / 60} ${s === 60 ? "minute" : "minutes"}`;
  return `${s} seconds`;
};

// Built by hand, not with toLocaleString, so the text is identical in every browser and on the server.
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const when = (secs: bigint | number) => {
  const d = new Date((Number(secs) + 3600) * 1000); // Lagos is UTC+1 all year
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}, ${p(d.getUTCHours())}:${p(d.getUTCMinutes())} Lagos time`;
};

export function agreementText(a: AgreementInput): string {
  const t = tokenOf(a.terms.token);
  const money = (v: bigint | number) => t.fmt(t.from(v));
  const r = a.thing.rules;
  const late = Number(r.late_secs) > 0;
  const lines = [
    `STAY AGREEMENT`,
    `On Whose Watch, stay ${a.stayId}, version ${AGREEMENT_VERSION}`,
    `Contract ${a.contract} on the Stellar test network`,
    ``,
    `1. The parties`,
    `Caretaker: ${a.host}`,
    `Guest: ${a.terms.guest}`,
    `Mediator: ${a.terms.mediator}`,
    `Each party is the holder of the Stellar account named above. A party signs this agreement and acts on the stay only with that account.`,
    ``,
    `2. The place`,
    `${a.thing.name} (${a.thing.kind}).`,
    `This agreement covers these items, each photographed by the caretaker before the stay:`,
    ...a.thing.items.map((it, i) => `  ${i + 1}. ${it}. Photo fingerprint ${a.photos[i] ?? "none"}`),
    ``,
    `3. Dates`,
    Number(a.terms.check_in) === 0 ? `The guest may check in as soon as they accept the offer.` : `The guest may check in from ${when(a.terms.check_in)}.`,
    `The guest hands the place back by ${when(a.terms.return_by)}.`,
    ``,
    `4. Money`,
    `Rent: ${money(a.terms.rent)}. Caution deposit: ${money(a.terms.deposit)}.`,
    `The guest pays both into the contract when booking. The contract pays the rent to the caretaker when the guest checks in. The deposit stays in the contract until the stay ends and is paid out only as this agreement says.`,
    ``,
    `5. Check-in`,
    `At check-in the guest photographs each item and may mark any item that is already faulty. If the caretaker agrees, the stay goes ahead. If not, either side may cancel and the guest is refunded in full. No claim can be made against the guest for an item marked faulty at check-in.`,
    `From check-in until the caretaker accepts the place back or the inspection time ends, the items are the guest's responsibility.`,
    ``,
    `6. Hand back and inspection`,
    `When the guest hands back, the guest photographs each item again. The caretaker then has ${span(r.inspect_secs)} to inspect and make any claim, naming each item and an amount. All claims together cannot be more than the deposit, and the rest of the deposit is returned to the guest straight away.`,
    `If the caretaker makes no claim in that time, the place is back in the caretaker's care and the deposit is returned to the guest in full. No claim for damage can be made after that time.`,
    ...(late
      ? [`A bill that arrives later for something that happened during the stay, such as a fine, may be claimed for ${span(r.late_secs)} after hand back. To cover it, ${Number(r.late_hold_bps) / 100}% of the deposit is held back for that time and then returned.`]
      : [`No bills can be claimed after the inspection time.`]),
    ``,
    `7. Disputes`,
    `If the guest accepts a claim, it is paid from the deposit. If the guest does not accept it, the mediator decides how much of the claimed amount goes to the caretaker, from nothing to the full claim, within ${span(r.decide_secs)}. If the mediator does not decide in that time, the claimed amount is returned to the guest.`,
    `The guest and the caretaker agree to the mediator named above deciding any dispute about this stay, and agree to be bound by the mediator's decision as recorded by the contract. That decision, this agreement and both parties' signatures are the record of the settlement.`,
    `The mediator agrees to decide fairly, on the evidence in the stay record, and declares no interest in either party.`,
    ``,
    `8. Refusing the place on arrival`,
    `If at check-in time the place is not as described, the guest may refuse it before checking in, with evidence. The deposit is returned at once. The mediator decides how much of the rent, if any, the caretaker keeps, within ${span(r.decide_secs)}. If the mediator does not decide in that time, the rent is returned to the guest.`,
    `If the guest neither checks in nor refuses within ${span(r.decide_secs)} of the check-in time, the caretaker keeps the rent and the deposit is returned to the guest.`,
    ``,
    `9. Cancelling`,
    `Before check-in time the guest may cancel and is refunded in full. The caretaker may cancel any time before check-in, the guest is refunded in full, and the cancellation is shown on the caretaker's public record.`,
    ``,
    `10. The record`,
    `The contract keeps the photo fingerprints, each step of the stay and the time it happened, and every payment. The parties accept that record as evidence of what happened during the stay.`,
    ``,
    `11. Signing`,
    `Each party signs the fingerprint of this text with the account named in clause 1. A signature can be checked by anyone against that account.`,
  ];
  return lines.join("\n");
}

export async function fingerprint(text: string): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, "0")).join("");
}

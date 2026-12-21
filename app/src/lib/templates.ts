/** What changes between kinds of rental. The contract is the same for all of them. */
export type Kind = "shortlet" | "car" | "equipment" | "hall";

export interface Template {
  kind: Kind;
  label: string;
  thing: string;
  items: string[];
  deposit: number; // dollars
  /** Rent per night or per day, in dollars. */
  rent: number;
  unit: string;
  /** Real-world rules, as a host would set them. */
  real: { inspect: string; late?: string; passOn: boolean };
  /** Rules used on testnet so a demo finishes in minutes. */
  rules: { inspect_secs: number; decide_secs: number; late_secs: number; late_hold_bps: number; can_pass: boolean };
  note: string;
}

/** Version 1 is shortlets in Lagos. The other kinds run on the same contract and are switched on in version 2. */
export const LIVE: Kind[] = ["shortlet"];
export const isLive = (k: string) => (LIVE as string[]).includes(k);
export const NEXT_NOTE = "Car hire, equipment and event halls run on the same contract and come in the next version.";

export const TEMPLATES: Record<Kind, Template> = {
  shortlet: {
    kind: "shortlet",
    label: "Shortlet",
    thing: "2-bed apartment, Lekki Phase 1",
    items: ["Bedside lamp", "Smart TV", "AC and remote", "Gas cooker", "Bathroom fittings", "Keys and access card"],
    deposit: 100,
    rent: 60,
    unit: "night",
    real: { inspect: "30 minutes", passOn: false },
    rules: { inspect_secs: 90, decide_secs: 600, late_secs: 0, late_hold_bps: 0, can_pass: false },
    note: "Nothing can be claimed once the caretaker's 30 minutes are over.",
  },
  car: {
    kind: "car",
    label: "Car hire",
    thing: "Toyota Corolla 2019, LND 482 KJ",
    items: ["Body and paint", "Windscreen", "Tyres and spare", "Fuel level", "Mileage", "Interior"],
    deposit: 150,
    rent: 45,
    unit: "day",
    real: { inspect: "15 minutes", late: "7 days, 20% kept back", passOn: false },
    rules: { inspect_secs: 60, decide_secs: 600, late_secs: 300, late_hold_bps: 2000, can_pass: false },
    note: "A traffic fine can arrive later, but only counts if it is dated during your hire.",
  },
  equipment: {
    kind: "equipment",
    label: "Equipment",
    thing: "Sony FX3 camera kit",
    items: ["Camera body (serial)", "Lens", "Batteries x3", "Charger", "Switches on and records"],
    deposit: 200,
    rent: 35,
    unit: "day",
    real: { inspect: "1 hour", passOn: false },
    rules: { inspect_secs: 90, decide_secs: 600, late_secs: 0, late_hold_bps: 0, can_pass: false },
    note: "The last check is that it switches on, so a dead camera is caught at handback.",
  },
  hall: {
    kind: "hall",
    label: "Event hall",
    thing: "Hall B, Victoria Island",
    items: ["Chairs (200)", "Tables (20)", "Sound system", "Stage lights", "Toilets"],
    deposit: 180,
    rent: 250,
    unit: "event",
    real: { inspect: "2 hours", passOn: true },
    rules: { inspect_secs: 120, decide_secs: 600, late_secs: 0, late_hold_bps: 0, can_pass: true },
    note: "The watch can pass from planner to vendor and back, and each person signs.",
  },
};

/**
 * Example listings, modelled on real Lagos listings (areas, prices at about N1,400 to the dollar,
 * house rules). They are run by the test caretakers in SAMPLE_HOST_SECRETS and labelled as examples.
 * Photos live in public/examples: replace a file and run the sync to update the listing.
 * slot is the index of the caretaker key in SAMPLE_HOST_SECRETS. cover is an optional main photo.
 */
export interface Example {
  id: string; slot: number; kind: "shortlet" | "car" | "equipment" | "hall"; currency: "usd" | "usdc";
  title: string; area: string; price: number; deposit: number; description: string; photos: string[]; cover?: string;
}

export const EXAMPLES: Example[] = [
  {
    "id": "jqcbdqjj",
    "slot": 0,
    "kind": "shortlet",
    "currency": "usd",
    "title": "2-bed apartment off Admiralty Way",
    "area": "Lekki Phase 1, Lagos",
    "price": 105,
    "deposit": 100,
    "description": "Two en-suite bedrooms on the second floor of a gated block off Admiralty Way. Power from the estate supply with a 10kVA inverter backup, fibre wifi, DSTV, a fitted kitchen and a small balcony. Security at the gate day and night. Up to 4 guests. Check-in from 2pm, checkout by 12 noon. No parties, and no loud music after 10pm. Priced like most 2-bed shortlets in Lekki Phase 1 (about ₦150,000 a night), with a ₦140,000 caution deposit.",
    "photos": [
      "l0_0.jpg",
      "l0_1.jpg",
      "l0_2.jpg",
      "l0_3.jpg",
      "l0_4.jpg",
      "l0_5.jpg"
    ]
  },
  {
    "id": "ujhqqhyb",
    "slot": 1,
    "kind": "shortlet",
    "currency": "usd",
    "title": "Self-contained studio near Herbert Macaulay Way",
    "area": "Yaba, Lagos",
    "price": 35,
    "deposit": 40,
    "description": "A studio for one or two people, a short walk from the Yaba tech hubs. Double bed, work desk, water heater, fast wifi and a prepaid electricity meter. Good for interviews, bootcamps and short work trips. Check-in from 1pm, checkout by 11am. No smoking indoors.",
    "photos": [
      "l1_0.jpg",
      "l1_1.jpg",
      "l1_2.jpg",
      "l1_3.jpg",
      "l1_4.jpg",
      "l1_5.jpg"
    ]
  },
  {
    "id": "17fa6r1o",
    "slot": 0,
    "kind": "car",
    "currency": "usd",
    "title": "Toyota Corolla 2019, automatic, self-drive",
    "area": "Ikeja GRA, Lagos",
    "price": 75,
    "deposit": 200,
    "description": "Clean 2019 Corolla with working AC, serviced last month. Self-drive within Lagos for drivers with a valid licence. Pick-up in Ikeja GRA, or at the airport for a small fee. Return it with the fuel at the level you took it. Tolls and traffic fines dated during your hire come out of the 20 percent of the deposit held back for seven days. Anything dated after you return it is refused by the contract.",
    "photos": [
      "l2_0.jpg",
      "l2_1.jpg",
      "l2_2.jpg",
      "l2_3.jpg",
      "l2_4.jpg",
      "l2_5.jpg"
    ]
  },
  {
    "id": "uviq3ydb",
    "slot": 1,
    "kind": "shortlet",
    "currency": "usdc",
    "title": "Compact room, paid in USDC",
    "area": "Surulere, Lagos",
    "price": 3,
    "deposit": 5,
    "description": "A small, tidy room in Surulere, priced in USDC so you can try paying by bank transfer through the test payment provider. On testnet each transfer is capped at 9 USDC, so this one is priced to fit. A real listing would charge like any other room in the area.",
    "photos": [
      "l3_0.jpg",
      "l3_1.jpg",
      "l3_2.jpg",
      "l3_3.jpg",
      "l3_4.jpg",
      "l3_5.jpg"
    ]
  },
  {
    "id": "fx3kit01",
    "slot": 1,
    "kind": "equipment",
    "currency": "usd",
    "title": "Sony FX3 cinema kit with 24-70mm lens",
    "area": "Surulere, Lagos",
    "price": 60,
    "deposit": 500,
    "description": "Full-frame Sony FX3 body with a 24-70mm f/2.8 lens, three batteries, a dual charger and two memory cards. Popular for music videos, weddings and brand shoots. Pick-up and return in Surulere, 9am to 7pm. The last check at handback is that it switches on and records, so a fault is caught before the deposit is released.",
    "photos": [
      "l4_0.jpg",
      "l4_1.jpg",
      "l4_2.jpg",
      "l4_3.jpg",
      "l4_4.jpg"
    ]
  },
  {
    "id": "hallopb1",
    "slot": 0,
    "kind": "hall",
    "currency": "usd",
    "title": "Event hall for 200 guests",
    "area": "Opebi, Ikeja, Lagos",
    "price": 640,
    "deposit": 300,
    "description": "Air-conditioned hall for weddings, birthdays, church and company events. 200 chairs, 20 round tables, a raised stage, PA system and stage lights, with parking and a backup diesel generator. Access from 8am on the day, out by 11pm. The watch can pass from the planner to the decorator and the caterer, so each vendor signs for what they used. Priced between the smaller and larger halls listed in Opebi (₦450,000 to ₦2,000,000 a day).",
    "photos": [
      "l5_0.jpg",
      "l5_1.jpg",
      "l5_2.jpg",
      "l5_3.jpg",
      "l5_4.jpg"
    ]
  }
];

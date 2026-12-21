/**
 * Example listings, modelled on real Lagos listings (areas, prices at about N1,400 to the dollar,
 * house rules). They are run by the test caretakers in SAMPLE_HOST_SECRETS and labelled as examples.
 * photos and cover are either a file in public/examples or the fingerprint of a stored photo.
 * The current ones were made with Recraft through Vercel AI Gateway (api/examples/photos), from the
 * prompts in lib/examplePhotos.ts. Change them here and run the sync to update the listings.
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
      "afae20f077413fba82a0e09cec35056086db9cf789249256ed9388e2d3365d9a",
      "38486ea5d1cf75f2a585c3ba2cdd5df416ec6869ce6982a3b3828a39ea54994a",
      "efe67300bbcd8324a033ffe66fb9bade3ae5b8d6aa78a3c0fbf91decd6e81cd6",
      "ceb275cc7cdc03d6b91183c9f42618d59d7ebf2ba4584ac7f98ab4aff6a7c395",
      "b0e1ffa7dd5c9b6be856871a9e9a4dc8ed83dfed4a90c7d6ddbb161bc7136792",
      "2062873434f2191509697e7c255f18bd041eb30d6cd7d75c12903a5285ce65e2"
    ],
    "cover": "1a2c330b5cad428f0b32a6edd7891b92a2617baa37001a41e57fc0643b4b8144"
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
      "a86502812f77939828906f5ab99973139ff85a281a9aeb26d1fb1868609160b1",
      "e58550765c624d3dad51fa9a00a4cab4322e7333cc7c80a8b3d4142c87666131",
      "c2dfcbb62f5611da54b99471de5a2978b6f16366c94ff549264dab431d85600e",
      "cc7402d27073964e7026b8b5259ebac224ed86429a406224989cde597f854b75",
      "ed376db456436626444708fbecf1a84282577e3a6c5b6002e132a33784581191",
      "42bd14c1318b273aa79011def17f53a2da7e3d4fe9face72d64b17d6ebbccc6c"
    ],
    "cover": "1431139d96da84da899abf509300ac832d0290d69247cf9ca92a909f0a9fe3c4"
  },
  {
    "id": "17fa6r1o",
    "slot": 2,
    "kind": "car",
    "currency": "usd",
    "title": "Toyota Corolla 2019, automatic, self-drive",
    "area": "Ikeja GRA, Lagos",
    "price": 75,
    "deposit": 200,
    "description": "Clean 2019 Corolla with working AC, serviced last month. Self-drive within Lagos for drivers with a valid licence. Pick-up in Ikeja GRA, or at the airport for a small fee. Return it with the fuel at the level you took it. Tolls and traffic fines dated during your hire come out of the 20 percent of the deposit held back for seven days. Anything dated after you return it is refused by the contract.",
    "photos": [
      "807f82d0f06704aa6da06ea4ecb263ea8b9bb8646d1c3a0fa8c6a71515c903d3",
      "af4e448cb010430a8602cd41fd12d10842a5e201b46d7e30df3644608eb6e077",
      "801a0c8db422f3a7e2c4f5acbed89fa463e6d0e48caba05db1338937fcad6209",
      "213945eb380b627dddb3447da4d90055b6e0822c3c89f98d2ebcb83a0cf0f3fa",
      "3a38710f9dcf72f8af319c61aec736ae82e891549e8072f8503abcf862217ae4",
      "2b3238b5969c40ea632573ff82fba294116728b0cf8c50a0be3bd1298843bba2"
    ],
    "cover": "43a28487bf3d765a63f77804a44537558caee2e02f13f2ada09ade91f4c3d511"
  },
  {
    "id": "uviq3ydb",
    "slot": 3,
    "kind": "shortlet",
    "currency": "usdc",
    "title": "Compact room, paid in USDC",
    "area": "Surulere, Lagos",
    "price": 3,
    "deposit": 5,
    "description": "A small, tidy room in Surulere, priced in USDC so you can try paying by bank transfer through the test payment provider. On testnet each transfer is capped at 9 USDC, so this one is priced to fit. A real listing would charge like any other room in the area.",
    "photos": [
      "fd70e55575f13f108f3d0dac21c83b4678ad4378532c01d5414a47893df15d5e",
      "4b5bf1ad4c92fa56a7cb23f672acc35754ea2ea503ffb0b09b0dd8a2f04f5ffc",
      "3122d6caa28a8344f17d3b74a5188d21b9f73d3a67254d942b86784ce13f7805",
      "46976bbea63a4c9382fc330e80de374d5d48bb748d8103fdacb396b5d0e58e80",
      "ea145ad0d35930a77f82456a985bedee1a4710d109739fbf469291cf4601f682",
      "263c1931070780d9df606b513de31580ed613d54b4914c377f666d271b90a9c6"
    ],
    "cover": "91a3d17cbf7d93670042e93efd3b2f495e58c517eaf4d1674d888332e83b2eae"
  },
  {
    "id": "fx3kit01",
    "slot": 4,
    "kind": "equipment",
    "currency": "usd",
    "title": "Sony FX3 cinema kit with 24-70mm lens",
    "area": "Surulere, Lagos",
    "price": 60,
    "deposit": 500,
    "description": "Full-frame Sony FX3 body with a 24-70mm f/2.8 lens, three batteries, a dual charger and two memory cards. Popular for music videos, weddings and brand shoots. Pick-up and return in Surulere, 9am to 7pm. The last check at handback is that it switches on and records, so a fault is caught before the deposit is released.",
    "photos": [
      "774ff2bb7b3fe17d2fb941bf9671dce32ff3edcf114ba10a23dbe818307ffd06",
      "27b8ccc16e14ef75c04c4812ccf9b6470620409b390ad8b5775f3562d657b76c",
      "e9834e85eaec791cd2784c81f52d2053d375be97ee25beedd046d7ace800278a",
      "823cea2284adb6f3e1b0b8d183a60e43a5f02e4e434333830c7de3854e740797",
      "ccbb82147847e07fd3489f0820d257bea24f7dfa95fa64926b38be754b02a48e"
    ],
    "cover": "defc1d6edd4f80f78916d14fcaf6199091fdf31e3f2a1e9b994c93f9232807f3"
  },
  {
    "id": "hallopb1",
    "slot": 5,
    "kind": "hall",
    "currency": "usd",
    "title": "Event hall for 200 guests",
    "area": "Opebi, Ikeja, Lagos",
    "price": 640,
    "deposit": 300,
    "description": "Air-conditioned hall for weddings, birthdays, church and company events. 200 chairs, 20 round tables, a raised stage, PA system and stage lights, with parking and a backup diesel generator. Access from 8am on the day, out by 11pm. The watch can pass from the planner to the decorator and the caterer, so each vendor signs for what they used. Priced between the smaller and larger halls listed in Opebi (₦450,000 to ₦2,000,000 a day).",
    "photos": [
      "35f6115839d2aba104f5e14b32d462aea5bd9e1b2ac869e3e8cf34c5d5135c1d",
      "26875e002967470ec883eec792695dfdb3739c7b78845c101cdafc4595492e75",
      "f231f31978372ae37ac9a748498c11264673880ca80d1743c170c5a6dd6a804d",
      "ed7b863e068ecc32a8e400fc0008cd0cd220e6a84acf7cf40f60b0e8d2a286b2",
      "a3952bb01a6f812330925faf3263c3f4682799a1629b27ed4ace602a7ef86f89"
    ],
    "cover": "3d30b694bb6dfac9bea1eeed30db340226fca4c4080e42f4e8c5a5e1c7e7f274"
  },
  {
    "id": "vi1bed01",
    "slot": 6,
    "kind": "shortlet",
    "currency": "usd",
    "title": "1-bed with lagoon view, Victoria Island",
    "area": "Victoria Island, Lagos",
    "price": 110,
    "deposit": 150,
    "description": "A serviced 1-bedroom on the 9th floor of a tower off Adeola Odeku Street, with a view over the lagoon. 24-hour power, lift, gym, fibre wifi, DSTV and a fitted kitchen. Walking distance to offices and restaurants on Victoria Island. Up to 2 guests. Check-in from 2pm, checkout by 12 noon. No parties.",
    "photos": [
      "7a539f04a6f41ca7e939407eb0bfbc7c2aa8af58076ecd9eae81223f5a09133f",
      "67e732491ec7fee578aa9a64127f8574fc1357c4271e68b256147be807669f05",
      "c21cb892748ec2759b3a05c0d60bae9f232bd07d633f2647bc9430952ec3ad06",
      "7b1aefcfc7e0018d71144c61aace71e1e65c6abe1353371625ef3760772ba91a",
      "fff7c7bc7dda5794de4152802b165254bf0f05acac5b9ca8a62ddd535974105b",
      "f7aa506394126c2ad7989444cfd3ac75051eec3bd0d2f3de728ae686fc016207"
    ],
    "cover": "8aec6d50fba26693c344e60b2f0047c1fa7bf20af187207c4c62d9543d17e3b6"
  },
  {
    "id": "ikoyi3bd1",
    "slot": 7,
    "kind": "shortlet",
    "currency": "usd",
    "title": "3-bed family apartment with garden, Ikoyi",
    "area": "Ikoyi, Lagos",
    "price": 230,
    "deposit": 300,
    "description": "A large 3-bedroom apartment in a quiet gated estate in Ikoyi, good for families and small groups. All bedrooms en-suite, a big living and dining room, a garden view, 24-hour power and security, and a parking space for two cars. Up to 6 guests. Check-in from 2pm, checkout by 12 noon. No events.",
    "photos": [
      "9fa1ed5f0cbc6de4df15dfe75c1263465ede50245974c8779a0729d7217858a0",
      "4e651bdcfec2cd497acf22925071c3618a20bbadf63eddafc4dbc8ce12b8d575",
      "ab7c4de386af95db91afc0c81fd3cf07b8adfeeeecfae4147f4315be88580402",
      "4542d146debee80136043f3f18b2a305c30b7455c933eae487b706e472993ca8",
      "2d954a4b78ff1f6d603aaf0c7dda0f7ed8ce3b4789b95d05d6e711b6c33ef0b8",
      "bff10dccab23ad1f86bd4acbf34ab33f9e7a7b948e6d61dc3c2eb8c4d132480b"
    ],
    "cover": "11d7c89e9e9cc5881d69528eb6d72c061a1b9b62e176b86d7144612ceb2b5391"
  },
  {
    "id": "ikejagr1",
    "slot": 8,
    "kind": "shortlet",
    "currency": "usd",
    "title": "1-bed near the airport, Ikeja GRA",
    "area": "Ikeja GRA, Lagos",
    "price": 70,
    "deposit": 70,
    "description": "A clean, quiet 1-bedroom in Ikeja GRA, about 15 minutes from the airport, so it suits short business trips and early flights. Power from the estate supply with inverter backup, wifi, DSTV and a small kitchen. Up to 2 guests. Check-in from 1pm, checkout by 11am.",
    "photos": [
      "049933158807559c504724703fe1fb7017080a11edbf5e73eb65709a4a7430cb",
      "b9cd63ab889278a2be853d226d2a236913882b68a77393b8561d94de3970a9b6",
      "c658442a6286a18317a363f416bd063087192ba4425e27982cafcbc96574ef55",
      "ddfab5984440d66cc796fe9bc8382bdff50bd5c4236f518b6f6c34f59c7dd2a9",
      "81d3f3bbd5e9a7f661d521589e980b5422577ce8f4fe38a274070a759feec637",
      "4f0ae273f4cc048cb7024af0f8a0932a56f2522b53d5e7a830c25fb798b15caf"
    ],
    "cover": "c86b4028e9dcb76b188a6dcd008d542e1380bbf3c652c024e250a5d44359bf59"
  },
  {
    "id": "sangtd2b",
    "slot": 9,
    "kind": "shortlet",
    "currency": "usd",
    "title": "New 2-bed in a gated estate, Sangotedo",
    "area": "Sangotedo, Ajah, Lagos",
    "price": 55,
    "deposit": 60,
    "description": "A newly finished 2-bedroom flat in a gated estate off the Lekki-Epe Expressway, good value for longer stays and families visiting the Ajah side. Prepaid power with a backup generator for the estate, wifi, and a fitted kitchen. Up to 4 guests. Check-in from 1pm, checkout by 11am. Discounts for stays of a week or more.",
    "photos": [
      "d2d8c1e501bc70c6d0dfca191972ccd640ab9405742589efef23fccb38326e08",
      "c664fbbcfc316669cd277b62c564442a4f4e5a2e492dcf076f3fa79547edab55",
      "546a84e4bb0d6fa73ac0de3931d4cb507e739e4fd019cfa6c03293213205e781",
      "7f82e8fb00998b300ed74e433580d5ab92f094c50d2620393d696076e9edc919",
      "6cc3ace68af64fe1b9a74a5f6db56d7b60e8295bd08e472c39edb938e2bdfbef",
      "944d268d0af74379f7a7754f74fa19dfac08bb73fe29c814f4eda5fb0b2bf514"
    ],
    "cover": "d31b0f4cf43df220bfd2c645900a9b872572fb656ae2a238a024431792310083"
  }
];

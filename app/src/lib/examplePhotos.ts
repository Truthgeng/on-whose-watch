/**
 * Prompts for the example listings' photos. Each listing describes one place in the same words
 * for every shot, so the main photo and the item photos look like the same place.
 */
const phone = "Realistic photo taken on a smartphone by a Lagos, Nigeria rental host for a listing. Natural light, true colours, slightly imperfect framing, no people, no text, no watermark, no logos.";

export const EXAMPLE_PHOTOS: Record<string, { place: string; cover: string; items: string[] }> = {
  jqcbdqjj: {
    place: "a furnished 2-bedroom serviced apartment in a gated block off Admiralty Way, Lekki Phase 1, Lagos: cream walls, grey porcelain floor tiles, warm wood accents",
    cover: "The living room: grey L-shaped sofa with patterned cushions, glass coffee table, rug, wall-mounted TV, white split air conditioner high on the wall, sliding glass door to a small balcony with burglar-proof bars, afternoon light.",
    items: [
      "Close-up of a bedside table with a standing bedside lamp with a fabric shade, switched on, next to a made double bed.",
      "A 55-inch smart TV mounted on the living room wall above a low wooden TV console, screen showing a home menu.",
      "A white split-unit air conditioner on the bedroom wall, its remote control resting on the bed below.",
      "A fitted kitchen with a four-burner gas cooker and oven, gas cylinder cabinet, clean worktop.",
      "A tiled bathroom with a shower, white toilet, wash basin with mirror and chrome taps.",
      "A set of apartment keys and a white access card on a wooden side table by the front door.",
    ],
  },
  ujhqqhyb: {
    place: "a compact self-contained studio apartment near Herbert Macaulay Way, Yaba, Lagos: white walls, beige floor tiles, simple modern furniture",
    cover: "The studio room: a double bed with grey bedding, a small work desk and chair by the window, a wardrobe, a wall TV, a ceiling fan, tidy and bright.",
    items: [
      "A small bedside lamp switched on beside the double bed.",
      "A 32-inch smart TV on a wall bracket facing the bed.",
      "A white split air conditioner above the window with its remote on the desk.",
      "A small kitchenette with a two-burner gas cooker on a counter and a sink.",
      "A small tiled bathroom with a shower, toilet, basin and a water heater on the wall.",
      "Door keys on a key ring lying next to a prepaid electricity meter card on a shelf.",
    ],
  },
  "17fa6r1o": {
    place: "a clean silver 2019 Toyota Corolla sedan, Nigerian number plate blurred, parked in a residential compound in Ikeja GRA, Lagos",
    cover: "Three-quarter front view of the car parked on interlocking paving stones under a mango tree, freshly washed.",
    items: [
      "Side view of the car showing the paint along both doors and the alloy wheels.",
      "Close-up of the clean, uncracked windscreen from the front.",
      "A front tyre and alloy wheel close-up, and the spare tyre in the open boot.",
      "The dashboard fuel gauge showing about three quarters full, engine running.",
      "The instrument cluster odometer reading 48,210 km.",
      "The interior: grey fabric front seats, steering wheel and dashboard, clean mats.",
    ],
  },
  uviq3ydb: {
    place: "a small tidy single room in a family house in Surulere, Lagos: pale green walls, tiled floor",
    cover: "The room: a single bed with a floral bedspread, a small wardrobe, a standing fan and a window with curtains.",
    items: [
      "A small bedside lamp on a stool next to the single bed.",
      "A small flat-screen TV on a wall shelf.",
      "A window air conditioner unit with its remote on the windowsill.",
      "A shared kitchen corner with a small gas cooker.",
      "A simple tiled bathroom with a shower and toilet.",
      "A room key on a plastic key tag held over the bed.",
    ],
  },
  fx3kit01: {
    place: "a Sony FX3 full-frame cinema camera kit for hire, laid out on a dark grey felt table in a small Surulere, Lagos rental studio",
    cover: "The whole kit laid out neatly: camera body, 24-70mm lens, three batteries, a dual charger and two memory cards in a hard case.",
    items: [
      "The camera body close-up from the bottom, showing the serial number label.",
      "The 24-70mm f/2.8 zoom lens standing on its rear cap, front element clean.",
      "Three camera batteries lined up side by side.",
      "A dual battery charger with its power cable, one green light on.",
      "The camera's flip-out screen showing a red REC indicator while recording.",
    ],
  },
  hallopb1: {
    place: "an air-conditioned event hall in Opebi, Ikeja, Lagos, set up for a celebration with white and gold decor",
    cover: "Wide view of the hall: rows of round tables with white cloths, a raised stage at the end, chandeliers and ceiling air conditioners.",
    items: [
      "Rows of white banquet chairs with gold sashes stacked and arranged.",
      "Round tables with white tablecloths set up across the hall floor.",
      "A PA system: two tall speakers on stands and a mixing desk beside the stage.",
      "Stage lights on a truss above the stage, warm beams on the backdrop.",
      "Clean restroom with tiled walls, sinks and mirrors.",
    ],
  },
  vi1bed01: {
    place: "a modern furnished 1-bedroom serviced apartment in a high-rise on Victoria Island, Lagos: white walls, light oak floors, floor-to-ceiling windows with a city and lagoon view",
    cover: "The open-plan living room: a cream sofa, a round coffee table, a wall TV, a split air conditioner, and floor-to-ceiling windows with a view over Victoria Island towers and the lagoon.",
    items: [
      "A bedside lamp with a white shade switched on beside a neatly made king bed with white linen.",
      "A 50-inch smart TV on the living room wall above a slim console.",
      "A white split air conditioner on the bedroom wall, remote on the bedside table.",
      "A modern kitchen with a built-in gas hob, oven and a breakfast bar.",
      "A bright bathroom with a glass shower, white toilet and a stone basin.",
      "Apartment keys and a building access card on the kitchen counter.",
    ],
  },
  ikoyi3bd1: {
    place: "a spacious 3-bedroom family apartment in a quiet gated estate in Ikoyi, Lagos: high ceilings, marble-look floor tiles, tall windows onto a leafy garden",
    cover: "The large living room: two grey sofas facing each other, a dining table for six, a big wall TV, ceiling air conditioners, tall windows looking onto a green garden.",
    items: [
      "A pair of bedside lamps switched on either side of a made double bed in the main bedroom.",
      "A 65-inch smart TV on the living room wall above a long wooden unit.",
      "A white split air conditioner above a bedroom window, remote on the dresser.",
      "A large fitted kitchen with a five-burner gas cooker, island and fridge.",
      "A master bathroom with a bathtub, separate shower and double basins.",
      "A bunch of house keys and a gate remote on a console table in the hallway.",
    ],
  },
  ikejagr1: {
    place: "a clean 1-bedroom serviced apartment in a small block in Ikeja GRA, Lagos: beige walls, grey floor tiles, simple modern furniture",
    cover: "The living room: a brown two-seater sofa, a small dining table for two, a wall TV and a split air conditioner, with a window onto a quiet street with trees.",
    items: [
      "A small bedside lamp switched on next to a made double bed.",
      "A 43-inch smart TV on a low stand in the living room.",
      "A split air conditioner above the bedroom door, remote beside it.",
      "A compact kitchen with a four-burner gas cooker and a small fridge.",
      "A tiled bathroom with a shower, toilet and basin.",
      "Door keys on a wooden key holder by the entrance.",
    ],
  },
  sangtd2b: {
    place: "a newly built 2-bedroom flat in a gated estate in Sangotedo, Ajah, Lagos: fresh white paint, cream floor tiles, simple new furniture",
    cover: "The living room: a black faux-leather sofa set, a centre table, a standing fan and a wall TV, with a window showing the estate's paved road and new houses.",
    items: [
      "A simple bedside lamp on a side table beside a made double bed.",
      "A 43-inch smart TV mounted above a small TV stand.",
      "A split air conditioner in the bedroom with the remote on the bed.",
      "A kitchen with a gas cooker, a gas cylinder beside it and white cabinets.",
      "A tiled bathroom with a shower, toilet and a water heater.",
      "A set of flat keys and an estate gate pass card on a shelf.",
    ],
  },
};

export const photoPrompt = (id: string, shot: string) => `${phone} The subject is ${EXAMPLE_PHOTOS[id].place}. ${shot}`;

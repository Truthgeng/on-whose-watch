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
};

export const photoPrompt = (id: string, shot: string) => `${phone} The subject is ${EXAMPLE_PHOTOS[id].place}. ${shot}`;

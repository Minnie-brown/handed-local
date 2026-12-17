// Sample makers for demo mode and for supabase/seed.sql (run `npm run seed:sql` after editing).
// Everything here is sample data except LULILY Designs, the founder's own shop.

import type { SampleSeller, Place } from "./types";

export const PLACES: Place[] = [
  {
    "label": "Hazlet, NJ 07730",
    "lat": 40.4223,
    "lng": -74.1696
  },
  {
    "label": "Keyport, NJ 07735",
    "lat": 40.4332,
    "lng": -74.1998
  },
  {
    "label": "Middletown, NJ 07748",
    "lat": 40.3946,
    "lng": -74.1168
  },
  {
    "label": "Red Bank, NJ 07701",
    "lat": 40.3471,
    "lng": -74.0643
  },
  {
    "label": "Holmdel, NJ 07733",
    "lat": 40.3451,
    "lng": -74.184
  },
  {
    "label": "Freehold, NJ 07728",
    "lat": 40.2601,
    "lng": -74.2738
  }
];

/** Towns offered when a maker sets up a shop: [name, lat, lng]. */
export const TOWNS: [string, number, number][] = [["Hazlet",40.4223,-74.1696],["Keyport",40.4332,-74.1998],["Matawan",40.4148,-74.2296],["Keansburg",40.4418,-74.1301],["Middletown",40.3946,-74.1168],["Holmdel",40.3451,-74.184],["Red Bank",40.3471,-74.0643],["Atlantic Highlands",40.4126,-74.0379],["Long Branch",40.3043,-73.9924],["Freehold",40.2601,-74.2738],["Colts Neck",40.2929,-74.1743],["Sayreville",40.4593,-74.361],["Aberdeen",40.4176,-74.2224],["Union Beach",40.4468,-74.1782],["Marlboro",40.3154,-74.2463],["Tinton Falls",40.3043,-74.1005]];

export const CATEGORIES = ["Apparel","Jewelry","Home","Candles & soap","Art & paper","Kids","Food & honey"] as const;

export const SAMPLE_SELLERS: SampleSeller[] = [
  {
    "slug": "lulily-designs",
    "name": "LULILY Designs",
    "town": "Hazlet",
    "lat": 40.4251,
    "lng": -74.1735,
    "color": "#e5337a",
    "categories": [
      "Apparel",
      "Jewelry",
      "Home",
      "Kids",
      "Art & paper"
    ],
    "bio": "Seasonal graphic sweatshirts, resin dishes, polymer clay earrings and kids' DIY kits, made in Hazlet by a mom and her three little artists.",
    "offersPickup": true,
    "pickupArea": "Porch pickup near Hazlet station",
    "pickupDays": [
      "Wed",
      "Sat"
    ],
    "pickupHours": "Wed 4–7pm · Sat 10am–2pm",
    "offersDropoff": true,
    "dropoffMiles": 8,
    "dropoffBaseCents": 300,
    "dropoffPerMileCents": 50,
    "views": 212,
    "products": [
      {
        "name": "Cozy Club Gift Set (6 pcs)",
        "priceCents": 2500,
        "artKind": "gift",
        "artColor": "#ffc6da",
        "artBg": "#3b1c52",
        "category": "Home",
        "shipCents": 900
      },
      {
        "name": "Holiday graphic sweatshirt",
        "priceCents": 3800,
        "artKind": "sweater",
        "artColor": "#e5337a",
        "artBg": "#ffe1ec",
        "category": "Apparel",
        "shipCents": 800
      },
      {
        "name": "Polymer clay hoop earrings",
        "priceCents": 1800,
        "artKind": "earrings",
        "artColor": "#ffb400",
        "artBg": "#fff1cc",
        "category": "Jewelry",
        "shipCents": 500
      },
      {
        "name": "Resin trinket dish",
        "priceCents": 1500,
        "artKind": "dish",
        "artColor": "#7ac3e8",
        "artBg": "#e6f4fb",
        "category": "Home",
        "shipCents": 800
      },
      {
        "name": "Kids DIY tote paint kit",
        "priceCents": 2000,
        "artKind": "tote",
        "artColor": "#3b1c52",
        "artBg": "#efe3f7",
        "category": "Kids",
        "shipCents": 800
      },
      {
        "name": "Glossy sticker pack (5)",
        "priceCents": 600,
        "artKind": "sticker",
        "artColor": "#1f8a5b",
        "artBg": "#dff4ea",
        "category": "Art & paper",
        "shipCents": 150
      }
    ]
  },
  {
    "slug": "bayshore",
    "name": "Bayshore Candle Co.",
    "town": "Keansburg",
    "lat": 40.4418,
    "lng": -74.1301,
    "color": "#c2410c",
    "categories": [
      "Candles & soap",
      "Home"
    ],
    "bio": "Small-batch soy candles poured in old jelly jars, scented like the bay in every season.",
    "offersPickup": true,
    "pickupArea": "Front stoop, Main St area",
    "pickupDays": [
      "Thu",
      "Sun"
    ],
    "pickupHours": "Thu 5–8pm · Sun noon–4pm",
    "offersDropoff": true,
    "dropoffMiles": 6,
    "dropoffBaseCents": 200,
    "dropoffPerMileCents": 50,
    "views": 154,
    "products": [
      {
        "name": "Salt Marsh soy candle",
        "priceCents": 2200,
        "artKind": "candle",
        "artColor": "#c2410c",
        "artBg": "#ffe8d9",
        "category": "Candles & soap",
        "shipCents": 900
      },
      {
        "name": "Beach bonfire travel tin",
        "priceCents": 1200,
        "artKind": "candle",
        "artColor": "#7c2d12",
        "artBg": "#fde2cf",
        "category": "Candles & soap",
        "shipCents": 900
      },
      {
        "name": "Wax melt sampler",
        "priceCents": 1000,
        "artKind": "soap",
        "artColor": "#f59e0b",
        "artBg": "#fff3d6",
        "category": "Candles & soap",
        "shipCents": 600
      }
    ]
  },
  {
    "slug": "twine",
    "name": "Twine & Tide Pottery",
    "town": "Atlantic Highlands",
    "lat": 40.4126,
    "lng": -74.0379,
    "color": "#0e7490",
    "categories": [
      "Home"
    ],
    "bio": "Wheel-thrown mugs and serving bowls glazed in harbor blues.",
    "offersPickup": true,
    "pickupArea": "Studio door, by appointment",
    "pickupDays": [
      "Sat",
      "Sun"
    ],
    "pickupHours": "Sat–Sun 11am–3pm",
    "offersDropoff": false,
    "dropoffMiles": 0,
    "dropoffBaseCents": 0,
    "dropoffPerMileCents": 0,
    "views": 98,
    "products": [
      {
        "name": "Harbor blue mug",
        "priceCents": 3400,
        "artKind": "mug",
        "artColor": "#0e7490",
        "artBg": "#d8f1f6",
        "category": "Home",
        "shipCents": 1100
      },
      {
        "name": "Nesting bowl set (3)",
        "priceCents": 6800,
        "artKind": "bowl",
        "artColor": "#155e75",
        "artBg": "#dcecf2",
        "category": "Home",
        "shipCents": 1600
      },
      {
        "name": "Bud vase",
        "priceCents": 2600,
        "artKind": "vase",
        "artColor": "#0891b2",
        "artBg": "#e0f5fa",
        "category": "Home",
        "shipCents": 1000
      }
    ]
  },
  {
    "slug": "hollow",
    "name": "Hollow Oak Woodworks",
    "town": "Holmdel",
    "lat": 40.3451,
    "lng": -74.184,
    "color": "#8a5a2b",
    "categories": [
      "Home",
      "Kids"
    ],
    "bio": "Cutting boards, toy cars and keepsake boxes from local fallen hardwood.",
    "offersPickup": true,
    "pickupArea": "Garage shop, Holmdel Rd",
    "pickupDays": [
      "Fri",
      "Sat"
    ],
    "pickupHours": "Fri 3–6pm · Sat 9am–noon",
    "offersDropoff": true,
    "dropoffMiles": 12,
    "dropoffBaseCents": 500,
    "dropoffPerMileCents": 60,
    "views": 131,
    "products": [
      {
        "name": "Walnut cutting board",
        "priceCents": 5800,
        "artKind": "board",
        "artColor": "#8a5a2b",
        "artBg": "#f3e6d8",
        "category": "Home",
        "shipCents": 1400
      },
      {
        "name": "Wooden toy car",
        "priceCents": 2400,
        "artKind": "car",
        "artColor": "#b07a3f",
        "artBg": "#f7ecdf",
        "category": "Kids",
        "shipCents": 800
      },
      {
        "name": "Keepsake box",
        "priceCents": 4200,
        "artKind": "box",
        "artColor": "#6b4420",
        "artBg": "#efe2d3",
        "category": "Home",
        "shipCents": 1000
      }
    ]
  },
  {
    "slug": "knit",
    "name": "Red Bank Knit Studio",
    "town": "Red Bank",
    "lat": 40.3471,
    "lng": -74.0643,
    "color": "#7c3aed",
    "categories": [
      "Apparel",
      "Kids"
    ],
    "bio": "Chunky hats, baby blankets and scarves hand-knit from soft merino.",
    "offersPickup": true,
    "pickupArea": "Café table on Broad St",
    "pickupDays": [
      "Tue",
      "Sat"
    ],
    "pickupHours": "Tue 6–8pm · Sat 10am–1pm",
    "offersDropoff": true,
    "dropoffMiles": 10,
    "dropoffBaseCents": 400,
    "dropoffPerMileCents": 50,
    "views": 176,
    "products": [
      {
        "name": "Chunky pom beanie",
        "priceCents": 3200,
        "artKind": "beanie",
        "artColor": "#7c3aed",
        "artBg": "#ece4fd",
        "category": "Apparel",
        "shipCents": 600
      },
      {
        "name": "Baby blanket",
        "priceCents": 6500,
        "artKind": "quilt",
        "artColor": "#a78bfa",
        "artBg": "#f2edff",
        "category": "Kids",
        "shipCents": 1300
      },
      {
        "name": "Ribbed scarf",
        "priceCents": 4000,
        "artKind": "scarf",
        "artColor": "#5b21b6",
        "artBg": "#ebe3fb",
        "category": "Apparel",
        "shipCents": 700
      }
    ]
  },
  {
    "slug": "soap",
    "name": "Matawan Soap Kitchen",
    "town": "Matawan",
    "lat": 40.4148,
    "lng": -74.2296,
    "color": "#16a34a",
    "categories": [
      "Candles & soap"
    ],
    "bio": "Cold-process soaps and shea balms with herbs from the backyard.",
    "offersPickup": true,
    "pickupArea": "Porch box, Matawan",
    "pickupDays": [
      "Mon",
      "Wed",
      "Fri"
    ],
    "pickupHours": "Mon/Wed/Fri 4–7pm",
    "offersDropoff": true,
    "dropoffMiles": 7,
    "dropoffBaseCents": 200,
    "dropoffPerMileCents": 40,
    "views": 88,
    "products": [
      {
        "name": "Lavender oat soap bar",
        "priceCents": 800,
        "artKind": "soap",
        "artColor": "#8b5cf6",
        "artBg": "#f0eafe",
        "category": "Candles & soap",
        "shipCents": 600
      },
      {
        "name": "Shea lip balm trio",
        "priceCents": 1200,
        "artKind": "balm",
        "artColor": "#16a34a",
        "artBg": "#e0f5e7",
        "category": "Candles & soap",
        "shipCents": 500
      },
      {
        "name": "Soap gift crate",
        "priceCents": 3000,
        "artKind": "gift",
        "artColor": "#16a34a",
        "artBg": "#e0f5e7",
        "category": "Candles & soap",
        "shipCents": 900
      }
    ]
  },
  {
    "slug": "print",
    "name": "Keyport Print Shop",
    "town": "Keyport",
    "lat": 40.4332,
    "lng": -74.1998,
    "color": "#1d4ed8",
    "categories": [
      "Art & paper",
      "Apparel"
    ],
    "bio": "Screen-printed shore town posters, tea towels and tees.",
    "offersPickup": true,
    "pickupArea": "Waterfront bench, Keyport",
    "pickupDays": [
      "Sat"
    ],
    "pickupHours": "Sat 9am–1pm",
    "offersDropoff": true,
    "dropoffMiles": 5,
    "dropoffBaseCents": 200,
    "dropoffPerMileCents": 50,
    "views": 120,
    "products": [
      {
        "name": "Keyport harbor poster",
        "priceCents": 2800,
        "artKind": "poster",
        "artColor": "#1d4ed8",
        "artBg": "#e0e9fd",
        "category": "Art & paper",
        "shipCents": 800
      },
      {
        "name": "Tea towel",
        "priceCents": 1600,
        "artKind": "towel",
        "artColor": "#2563eb",
        "artBg": "#e6eeff",
        "category": "Home",
        "shipCents": 600
      },
      {
        "name": "Shore town tee",
        "priceCents": 3000,
        "artKind": "sweater",
        "artColor": "#1d4ed8",
        "artBg": "#e0e9fd",
        "category": "Apparel",
        "shipCents": 800
      }
    ]
  },
  {
    "slug": "quilt",
    "name": "Little Sprout Quilts",
    "town": "Middletown",
    "lat": 40.3946,
    "lng": -74.1168,
    "color": "#db2777",
    "categories": [
      "Kids",
      "Home"
    ],
    "bio": "Patchwork quilts, crib mobiles and soft books for little ones.",
    "offersPickup": false,
    "pickupArea": "",
    "pickupDays": [],
    "pickupHours": "",
    "offersDropoff": true,
    "dropoffMiles": 10,
    "dropoffBaseCents": 400,
    "dropoffPerMileCents": 40,
    "views": 64,
    "products": [
      {
        "name": "Patchwork crib quilt",
        "priceCents": 9500,
        "artKind": "quilt",
        "artColor": "#db2777",
        "artBg": "#fde4ef",
        "category": "Kids",
        "shipCents": 1300
      },
      {
        "name": "Felt crib mobile",
        "priceCents": 4500,
        "artKind": "mobile",
        "artColor": "#f472b6",
        "artBg": "#fdeef5",
        "category": "Kids",
        "shipCents": 900
      }
    ]
  },
  {
    "slug": "glass",
    "name": "Shore Glass Studio",
    "town": "Long Branch",
    "lat": 40.3043,
    "lng": -73.9924,
    "color": "#0891b2",
    "categories": [
      "Home",
      "Jewelry"
    ],
    "bio": "Fused-glass ornaments, sea-glass pendants and suncatchers.",
    "offersPickup": true,
    "pickupArea": "Studio, Broadway",
    "pickupDays": [
      "Thu",
      "Sat"
    ],
    "pickupHours": "Thu 4–7pm · Sat 11am–4pm",
    "offersDropoff": false,
    "dropoffMiles": 0,
    "dropoffBaseCents": 0,
    "dropoffPerMileCents": 0,
    "views": 110,
    "products": [
      {
        "name": "Sea glass pendant",
        "priceCents": 3600,
        "artKind": "pendant",
        "artColor": "#0891b2",
        "artBg": "#dff5fa",
        "category": "Jewelry",
        "shipCents": 500
      },
      {
        "name": "Wave suncatcher",
        "priceCents": 3000,
        "artKind": "sun",
        "artColor": "#06b6d4",
        "artBg": "#e0f8fb",
        "category": "Home",
        "shipCents": 700
      }
    ]
  },
  {
    "slug": "leather",
    "name": "Freehold Leather Goods",
    "town": "Freehold",
    "lat": 40.2601,
    "lng": -74.2738,
    "color": "#92400e",
    "categories": [
      "Apparel"
    ],
    "bio": "Hand-stitched wallets, key fobs and dog collars.",
    "offersPickup": true,
    "pickupArea": "Farmers market stall",
    "pickupDays": [
      "Sat"
    ],
    "pickupHours": "Sat 8am–noon",
    "offersDropoff": true,
    "dropoffMiles": 15,
    "dropoffBaseCents": 500,
    "dropoffPerMileCents": 60,
    "views": 73,
    "products": [
      {
        "name": "Slim card wallet",
        "priceCents": 4800,
        "artKind": "wallet",
        "artColor": "#92400e",
        "artBg": "#f6e7d7",
        "category": "Apparel",
        "shipCents": 600
      },
      {
        "name": "Leather key fob",
        "priceCents": 1400,
        "artKind": "fob",
        "artColor": "#b45309",
        "artBg": "#fbeedc",
        "category": "Apparel",
        "shipCents": 400
      }
    ]
  },
  {
    "slug": "honey",
    "name": "Colts Neck Honey House",
    "town": "Colts Neck",
    "lat": 40.2929,
    "lng": -74.1743,
    "color": "#ca8a04",
    "categories": [
      "Food & honey",
      "Candles & soap"
    ],
    "bio": "Raw wildflower honey and beeswax candles from our own hives.",
    "offersPickup": true,
    "pickupArea": "Farm stand",
    "pickupDays": [
      "Fri",
      "Sat",
      "Sun"
    ],
    "pickupHours": "Fri–Sun 10am–5pm",
    "offersDropoff": true,
    "dropoffMiles": 12,
    "dropoffBaseCents": 300,
    "dropoffPerMileCents": 50,
    "views": 140,
    "products": [
      {
        "name": "Raw wildflower honey 16oz",
        "priceCents": 1800,
        "artKind": "honey",
        "artColor": "#ca8a04",
        "artBg": "#fff4cf",
        "category": "Food & honey",
        "shipCents": 1000
      },
      {
        "name": "Beeswax taper pair",
        "priceCents": 1600,
        "artKind": "candle",
        "artColor": "#eab308",
        "artBg": "#fff7d6",
        "category": "Candles & soap",
        "shipCents": 900
      }
    ]
  },
  {
    "slug": "beads",
    "name": "Sayreville Beadworks",
    "town": "Sayreville",
    "lat": 40.4593,
    "lng": -74.361,
    "color": "#be185d",
    "categories": [
      "Jewelry"
    ],
    "bio": "Seed-bead bracelets and name bracelets made to order.",
    "offersPickup": true,
    "pickupArea": "Library parking lot",
    "pickupDays": [
      "Tue",
      "Thu"
    ],
    "pickupHours": "Tue/Thu 5–7pm",
    "offersDropoff": false,
    "dropoffMiles": 0,
    "dropoffBaseCents": 0,
    "dropoffPerMileCents": 0,
    "views": 57,
    "products": [
      {
        "name": "Custom name bracelet",
        "priceCents": 1400,
        "artKind": "beads",
        "artColor": "#be185d",
        "artBg": "#fce4ef",
        "category": "Jewelry",
        "shipCents": 500
      },
      {
        "name": "Stacking bracelet set",
        "priceCents": 2200,
        "artKind": "beads",
        "artColor": "#9d174d",
        "artBg": "#fbe0ec",
        "category": "Jewelry",
        "shipCents": 500
      }
    ]
  }
];

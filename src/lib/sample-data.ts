// Starter shop for demo mode and for supabase/seed.sql (run `npm run seed:sql` after editing).
// Only LULILY Designs, the founder's own shop. Other makers join through the app.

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
  }
];

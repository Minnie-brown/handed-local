import { DAYS, type Seller } from "./types";

export const pad = (n: number) => String(n).padStart(2, "0");

/** Local date as YYYY-MM-DD, offset by a number of days. */
export function today(offset = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function fmtDate(s: string): string {
  if (!s) return "";
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

export function dayOf(s: string): string {
  const [y, m, d] = s.split("-").map(Number);
  return DAYS[(new Date(y, m - 1, d).getDay() + 6) % 7];
}

/** Next date (from tomorrow) that falls on one of the given days. */
export function nextDay(days: string[]): string {
  for (let o = 1; o < 15; o++) {
    const t = today(o);
    if (days.includes(dayOf(t))) return t;
  }
  return today(1);
}

export function money(cents: number): string {
  return "$" + (cents / 100).toFixed(2).replace(/\.00$/, "");
}

export function miles(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 3958.8;
  const r = (x: number) => (x * Math.PI) / 180;
  const dl = r(b.lat - a.lat);
  const dg = r(b.lng - a.lng);
  const h = Math.sin(dl / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dg / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Drop-off fee, rounded to the nearest 50 cents. Mirrors create_request() in the database. */
export function dropFeeCents(s: Seller, distance: number): number {
  return Math.round((s.dropoffBaseCents + s.dropoffPerMileCents * distance) / 50) * 50;
}

export function canDrop(s: Seller, distance: number): boolean {
  return s.offersDropoff && distance <= s.dropoffMiles;
}

export function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return base.length >= 2 ? base : "shop";
}

export const ART_FOR_CATEGORY: Record<string, string> = {
  Apparel: "sweater",
  Jewelry: "earrings",
  Home: "dish",
  "Candles & soap": "candle",
  "Art & paper": "poster",
  Kids: "car",
  "Food & honey": "honey",
};

export const SHOP_COLORS = ["#e5337a", "#7c3aed", "#0e7490", "#c2410c", "#1d4ed8", "#16a34a"];

/** Turn database or network errors into a sentence a person can act on. */
export function errorText(e: unknown): string {
  if (e && typeof e === "object" && "message" in e) return String((e as { message: unknown }).message);
  return "Something went wrong. Please try again.";
}

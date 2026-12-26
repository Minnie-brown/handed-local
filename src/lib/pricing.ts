// Handed Local pricing, in one place. Change it here and every page follows.
export const PLAN_PRICE = "$9.99";
export const PLAN_PRICE_CENTS = 999;
export const FREE_MONTHS = 3;
export const FREE_DAYS = 90;

/**
 * Handed Local's fee on each card sale, as a percent of the item price (not the drop-off fee).
 * Default 8. Vercel's PLATFORM_FEE_PERCENT setting can change it (0 turns it off).
 */
export const SALE_FEE_PERCENT = (() => {
  const raw = process.env.PLATFORM_FEE_PERCENT;
  const n = raw === undefined || raw === "" ? 8 : Number(raw);
  return Number.isFinite(n) ? Math.min(50, Math.max(0, n)) : 8;
})();

/**
 * Does the sale fee apply during a maker's free months? No: the free months are fully free.
 * (Setting SALE_FEE_DURING_FREE_MONTHS=true in Vercel would charge it from the first sale.)
 */
export const SALE_FEE_DURING_FREE_MONTHS = process.env.SALE_FEE_DURING_FREE_MONTHS === "true";

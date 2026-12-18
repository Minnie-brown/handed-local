import type { PlanStatus, ReviewStatus } from "./types";

/** Same rule as public.shop_is_open in the database. */
export function shopIsOpen(review: ReviewStatus, plan: PlanStatus, trialEndsAt: string | null, now = Date.now()): boolean {
  if (review !== "approved") return false;
  if (plan === "exempt" || plan === "trialing" || plan === "active" || plan === "past_due") return true;
  return trialEndsAt ? new Date(trialEndsAt).getTime() > now : false;
}

export const niceDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : "";

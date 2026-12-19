import type { PlanStatus, ReviewStatus } from "./types";

/**
 * Same rule as the database: approved, payouts set up (cards required), and on a
 * free month or a plan. Demo mode passes payoutsReady = true since it has no Stripe.
 */
export function shopIsOpen(review: ReviewStatus, plan: PlanStatus, trialEndsAt: string | null, payoutsReady = true, now = Date.now()): boolean {
  if (review !== "approved" || !payoutsReady) return false;
  if (plan === "exempt" || plan === "trialing" || plan === "active" || plan === "past_due") return true;
  return trialEndsAt ? new Date(trialEndsAt).getTime() > now : false;
}

export const niceDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : "";

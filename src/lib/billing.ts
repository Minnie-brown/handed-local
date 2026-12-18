// Maker plan billing: keep each shop's plan_status in step with its Stripe subscription.
import "server-only";

import type Stripe from "stripe";
import type { PlanStatus } from "./types";
import { admin, HttpError, must, stripe } from "./server";

const STATUS: Record<string, PlanStatus> = {
  trialing: "trialing",
  active: "active",
  past_due: "past_due",
  unpaid: "past_due",
  canceled: "canceled",
  incomplete_expired: "canceled",
  paused: "canceled",
};

export interface ShopForBilling {
  id: string;
  name: string;
  review_status: string;
  plan_status: PlanStatus;
  trial_ends_at: string | null;
}

export async function ownShopForBilling(userId: string): Promise<ShopForBilling> {
  const shop = await must(
    admin().from("sellers").select("id, name, review_status, plan_status, trial_ends_at").eq("owner_id", userId).maybeSingle(),
  );
  if (!shop) throw new HttpError(404, "You don't have a shop yet.");
  return shop as ShopForBilling;
}

/** Record a subscription's state on its shop. Safe to call more than once. */
export async function applySubscription(sub: Stripe.Subscription): Promise<void> {
  const customer = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
  let sellerId = sub.metadata?.seller_id || null;
  if (!sellerId) {
    const row = await must(admin().from("seller_billing").select("seller_id").eq("stripe_customer_id", customer).maybeSingle());
    sellerId = (row as { seller_id: string } | null)?.seller_id ?? null;
  }
  if (!sellerId) return; // not one of ours

  const shop = await must(admin().from("sellers").select("plan_status, trial_ends_at").eq("id", sellerId).maybeSingle()) as
    | { plan_status: PlanStatus; trial_ends_at: string | null }
    | null;
  if (!shop || shop.plan_status === "exempt") return;

  const status = STATUS[sub.status];
  if (!status) return; // 'incomplete': wait for the next update
  const patch: Record<string, unknown> = { plan_status: status };
  if (sub.trial_end) {
    const end = new Date(sub.trial_end * 1000).toISOString();
    if (!shop.trial_ends_at || end > shop.trial_ends_at) patch.trial_ends_at = end;
  }
  await must(admin().from("sellers").update(patch).eq("id", sellerId));
  await must(
    admin().from("seller_billing").update({ stripe_subscription_id: sub.id, updated_at: new Date().toISOString() }).eq("seller_id", sellerId),
  );
}

/** Look up the shop's newest subscription in Stripe and record it (used after checkout, in case the webhook is slow). */
export async function syncShopPlan(sellerId: string): Promise<void> {
  const row = await must(admin().from("seller_billing").select("stripe_customer_id").eq("seller_id", sellerId).maybeSingle()) as
    | { stripe_customer_id: string }
    | null;
  if (!row) return;
  const subs = await stripe().subscriptions.list({ customer: row.stripe_customer_id, status: "all", limit: 1 });
  if (subs.data[0]) await applySubscription(subs.data[0]);
}

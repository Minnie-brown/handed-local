// Seller hub: start the Maker plan in Stripe Checkout. The free months carry over as a Stripe trial.
import { ownShopForBilling } from "@/lib/billing";
import { PLAN_PRICE_CENTS } from "@/lib/pricing";
import { admin, caller, handle, HttpError, json, must, siteOrigin, stripe, limit } from "@/lib/server";

export const runtime = "nodejs";

export const POST = handle(async (req: Request) => {
  const { user } = await caller(req);
  await limit(user.id, "billing_link", 20, 3600);
  const shop = await ownShopForBilling(user.id);
  if (shop.review_status !== "approved") throw new HttpError(400, "Your shop needs to be approved before you start a plan.");
  if (shop.plan_status === "exempt") throw new HttpError(400, "Your shop doesn't need a plan.");
  if (["trialing", "active", "past_due"].includes(shop.plan_status))
    throw new HttpError(400, "You already have a plan. Use Manage plan to change your card or cancel.");

  let row = await must(admin().from("seller_billing").select("stripe_customer_id").eq("seller_id", shop.id).maybeSingle()) as
    | { stripe_customer_id: string }
    | null;
  if (!row) {
    const customer = await stripe().customers.create(
      { email: user.email, name: shop.name, metadata: { seller_id: shop.id } },
      { idempotencyKey: `customer-${shop.id}` },
    );
    await must(admin().from("seller_billing").upsert({ seller_id: shop.id, stripe_customer_id: customer.id }));
    row = { stripe_customer_id: customer.id };
  }

  // Keep the rest of the free months. Stripe needs a trial to end at least 48 hours from now.
  const trialEnd = shop.trial_ends_at ? Math.floor(new Date(shop.trial_ends_at).getTime() / 1000) : 0;
  const keepTrial = trialEnd > Date.now() / 1000 + 49 * 3600;

  const origin = siteOrigin(req);
  const session = await stripe().checkout.sessions.create({
    mode: "subscription",
    customer: row.stripe_customer_id,
    client_reference_id: shop.id,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "usd",
          unit_amount: PLAN_PRICE_CENTS,
          recurring: { interval: "month" },
          product_data: { name: "Handed Local Maker plan" },
        },
      },
    ],
    payment_method_collection: "always",
    subscription_data: { metadata: { seller_id: shop.id }, ...(keepTrial ? { trial_end: trialEnd } : {}) },
    success_url: `${origin}/hub?plan=done`,
    cancel_url: `${origin}/hub`,
  });
  if (!session.url) throw new HttpError(500, "Stripe didn't return a checkout page.");
  return json({ url: session.url });
});

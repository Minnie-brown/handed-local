// Seller hub: Stripe's customer portal, where a maker changes their card or cancels the plan.
import { admin, caller, handle, HttpError, json, must, siteOrigin, stripe, limit } from "@/lib/server";
import { ownShopForBilling } from "@/lib/billing";

export const runtime = "nodejs";

export const POST = handle(async (req: Request) => {
  const { user } = await caller(req);
  await limit(user.id, "billing_link", 20, 3600);
  const shop = await ownShopForBilling(user.id);
  const row = await must(admin().from("seller_billing").select("stripe_customer_id").eq("seller_id", shop.id).maybeSingle()) as
    | { stripe_customer_id: string }
    | null;
  if (!row) throw new HttpError(400, "You haven't started a plan yet.");
  const portal = await stripe().billingPortal.sessions.create({ customer: row.stripe_customer_id, return_url: `${siteOrigin(req)}/hub` });
  return json({ url: portal.url });
});

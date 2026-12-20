// Seller hub: one-time link to the shop's Stripe Express dashboard (payouts, bank account).
import { admin, caller, handle, HttpError, json, must, ownShop, siteOrigin, stripe, limit } from "@/lib/server";

export const runtime = "nodejs";

export const POST = handle(async (req: Request) => {
  const { user } = await caller(req);
  await limit(user.id, "stripe_link", 20, 3600);
  const shop = await ownShop(user.id);
  const row = await must(admin().from("seller_stripe").select("stripe_account_id").eq("seller_id", shop.id).maybeSingle());
  if (!row) throw new HttpError(400, "Set up payouts first.");
  const link = await stripe().v2.core.accountLinks.create({
    account: row.stripe_account_id,
    use_case: { type: "account_dashboard", account_dashboard: { refresh_url: `${siteOrigin(req)}/hub` } },
  });
  return json({ url: link.url });
});

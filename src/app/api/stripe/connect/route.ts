// Seller hub: start or continue Stripe payout setup. Returns a one-time Stripe link.
import { admin, caller, handle, json, must, ownShop, siteOrigin, stripe, limit } from "@/lib/server";

export const runtime = "nodejs";

export const POST = handle(async (req: Request) => {
  const { user } = await caller(req);
  await limit(user.id, "stripe_link", 20, 3600);
  const shop = await ownShop(user.id);
  const origin = siteOrigin(req);

  let row = await must(admin().from("seller_stripe").select("stripe_account_id").eq("seller_id", shop.id).maybeSingle());
  if (!row) {
    // Marketplace setup: the shop receives transfers from Handed Local's sales.
    const acct = await stripe().v2.core.accounts.create(
      {
        contact_email: user.email ?? undefined,
        display_name: shop.name,
        dashboard: "express",
        identity: { country: "us" },
        defaults: { responsibilities: { fees_collector: "application", losses_collector: "application" } },
        configuration: { recipient: { capabilities: { stripe_balance: { stripe_transfers: { requested: true } } } } },
        metadata: { seller_id: shop.id },
      },
      { idempotencyKey: `acct-${shop.id}` },
    );
    await must(admin().from("seller_stripe").insert({ seller_id: shop.id, stripe_account_id: acct.id }));
    row = { stripe_account_id: acct.id };
  }

  const link = await stripe().v2.core.accountLinks.create({
    account: row.stripe_account_id,
    use_case: {
      type: "account_onboarding",
      account_onboarding: {
        refresh_url: `${origin}/hub?stripe=retry`,
        return_url: `${origin}/hub?stripe=done`,
      },
    },
  });
  return json({ url: link.url });
});

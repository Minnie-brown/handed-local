// Seller hub: is this shop set up to take cards? Also re-checks Stripe after onboarding.
import { caller, handle, json, missingPaymentSettings, ownShop, paymentsConfigured, refreshShopStripe, limit } from "@/lib/server";

export const runtime = "nodejs";

export const POST = handle(async (req: Request) => {
  if (!paymentsConfigured()) return json({ configured: false, connected: false, active: false, missing: missingPaymentSettings() });
  const { user } = await caller(req);
  await limit(user.id, "stripe_status", 120, 3600);
  const shop = await ownShop(user.id);
  const s = await refreshShopStripe(shop.id);
  return json({ configured: true, connected: s.connected, active: s.active, missing: missingPaymentSettings() });
});

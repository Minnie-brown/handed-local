// Seller hub: refresh the shop's plan from Stripe (after returning from checkout).
import { caller, handle, json, limit } from "@/lib/server";
import { ownShopForBilling, syncShopPlan } from "@/lib/billing";

export const runtime = "nodejs";

export const POST = handle(async (req: Request) => {
  const { user } = await caller(req);
  await limit(user.id, "billing_sync", 60, 3600);
  const shop = await ownShopForBilling(user.id);
  await syncShopPlan(shop.id);
  return json({ ok: true });
});

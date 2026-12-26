// Review shops: remove a shop completely. The database step checks the caller is an admin
// (with their 2-step code) and that no orders are still in progress, then deletes the shop,
// its items and its order history. Here we also delete its photos and cancel its Maker plan.
import { admin, caller, handle, json, limit, paymentsConfigured, rpc, stripe, uuid } from "@/lib/server";

export const runtime = "nodejs";

async function removeFolder(bucket: string, folder: string) {
  const store = admin().storage.from(bucket);
  for (let round = 0; round < 20; round++) {
    const { data, error } = await store.list(folder, { limit: 100 });
    if (error) throw error;
    const files = (data ?? []).filter((f) => f.id).map((f) => `${folder}/${f.name}`);
    if (!files.length) return;
    const { error: delError } = await store.remove(files);
    if (delError) throw delError;
  }
}

export const POST = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { user, db } = await caller(req);
  await limit(user.id, "admin_remove", 30, 3600);
  const id = uuid((await ctx.params).id, "shop");

  const rows = await rpc<{ request_ids: string[] | null; stripe_subscription_id: string | null }[]>(db, "admin_remove_shop", { p_seller_id: id });
  const row = rows?.[0];
  const problems: string[] = [];

  // Photos: the shop's own folder, plus each past order's hand-off photos.
  try {
    await removeFolder("photos", id);
    for (const rid of row?.request_ids ?? []) await removeFolder("handoffs", rid);
  } catch (e) {
    console.error("Remove shop: photo cleanup failed", id, e);
    problems.push("Some photos couldn't be deleted. They're no longer linked to anything.");
  }

  // Maker plan: stop future charges.
  if (row?.stripe_subscription_id && paymentsConfigured()) {
    try {
      const sub = await stripe().subscriptions.retrieve(row.stripe_subscription_id);
      if (sub.status !== "canceled" && sub.status !== "incomplete_expired") await stripe().subscriptions.cancel(sub.id);
    } catch (e) {
      console.error("Remove shop: plan cancel failed", id, e);
      problems.push(`Their Maker plan couldn't be cancelled automatically. In Stripe, open Subscriptions, find ${row.stripe_subscription_id} and cancel it.`);
    }
  }
  return json({ ok: true, problems });
});

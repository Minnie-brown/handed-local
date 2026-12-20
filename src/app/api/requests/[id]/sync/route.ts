// After the buyer's card form succeeds, record that the card is held.
// (The Stripe webhook does the same thing; this makes it show up right away.)
import { admin, caller, handle, HttpError, json, limit, must, stripe, uuid } from "@/lib/server";
import { applyPaymentIntent } from "@/lib/payments";

export const runtime = "nodejs";

export const POST = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { user } = await caller(req);
  await limit(user.id, "api_sync", 120, 3600);
  const id = uuid((await ctx.params).id, "request");
  const r = await must(admin().from("requests").select("buyer_id, payment_intent_id").eq("id", id).maybeSingle());
  if (!r || r.buyer_id !== user.id) throw new HttpError(404, "Request not found.");
  if (!r.payment_intent_id) return json({ ok: true });
  const pi = await stripe().paymentIntents.retrieve(r.payment_intent_id);
  const status = await applyPaymentIntent(pi);
  return json({ ok: true, paymentStatus: status });
});

// Move a request along (accept, decline, ready, handed over, cancel) and keep the money in step.
// Buyers pay when they request. Handed over needs the maker's hand-off photo.
// Decline or cancel refunds the payment (or releases an older card hold).
import { admin, body, caller, handle, HttpError, json, limit, must, rpc, stripe, uuid } from "@/lib/server";

export const runtime = "nodejs";

const ACTIONS = new Set(["accept", "decline", "ready", "complete", "cancel"]);

export const POST = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { user, db } = await caller(req);
  await limit(user.id, "api_status", 120, 3600);
  const id = uuid((await ctx.params).id, "request");
  const b = await body<{ action: string; reply: string; photoPath: string }>(req);
  const action = String(b.action ?? "");
  const reply = typeof b.reply === "string" ? b.reply.slice(0, 500) : "";
  const photoPath = b.photoPath;
  if (!ACTIONS.has(action)) throw new HttpError(400, "Unknown action.");

  const r = await must(admin().from("requests")
    .select("id, buyer_id, status, payment_status, payment_intent_id, seller:sellers(owner_id)")
    .eq("id", id).maybeSingle()) as unknown as {
      id: string; buyer_id: string; status: string; payment_status: string; payment_intent_id: string | null;
      seller: { owner_id: string | null } | null;
    } | null;
  if (!r) throw new HttpError(404, "Request not found.");
  const isSeller = r.seller?.owner_id === user.id;

  // Handed over: check the photo is really in this order's folder, then record it.
  if (action === "complete") {
    if (!isSeller) throw new HttpError(403, "Only the shop can do that.");
    if (r.status !== "accepted" && r.status !== "ready") throw new HttpError(409, `Can't hand over a request that is ${r.status}.`);
    const file = typeof photoPath === "string" && photoPath.startsWith(`${r.id}/`) ? photoPath.slice(r.id.length + 1) : "";
    if (!/^[A-Za-z0-9-]{1,64}\.jpg$/.test(file)) throw new HttpError(400, "Take a hand-off photo to finish this order.");
    const { data: files, error } = await admin().storage.from("handoffs").list(r.id, { search: file });
    if (error) throw error;
    if (!files?.some((f) => f.name === file)) throw new HttpError(400, "The hand-off photo didn't upload. Please take it again.");
    await must(admin().from("requests").update({ handoff_photo_path: `${r.id}/${file}`, handoff_at: new Date().toISOString() }).eq("id", r.id));
  }

  if (action === "complete" && isSeller && r.payment_status === "authorized" && r.payment_intent_id
      && (r.status === "accepted" || r.status === "ready")) {
    try {
      await stripe().paymentIntents.capture(r.payment_intent_id, {}, { idempotencyKey: `capture-${r.id}` });
      await must(admin().from("requests").update({ payment_status: "captured" }).eq("id", r.id));
    } catch (e) {
      const pi = await stripe().paymentIntents.retrieve(r.payment_intent_id);
      if (pi.status === "succeeded") {
        await must(admin().from("requests").update({ payment_status: "captured" }).eq("id", r.id));
      } else if (pi.status === "canceled") {
        await must(admin().from("requests").update({ payment_status: "canceled" }).eq("id", r.id));
        throw new HttpError(409, "The card hold expired before hand-off, so the card wasn't charged. Ask the buyer to send a new request, then hand it over on that one.");
      } else {
        throw e;
      }
    }
  }

  await rpc(db, "update_request_status", { p_request_id: id, p_action: action, p_reply: reply });

  if ((action === "decline" || action === "cancel") && r.payment_intent_id && r.payment_status === "captured") {
    // Paid up front: give the buyer their money back, and take it back from the maker's payout.
    try {
      await stripe().refunds.create(
        { payment_intent: r.payment_intent_id, reverse_transfer: true, refund_application_fee: true, metadata: { request_id: r.id } },
        { idempotencyKey: `refund-${r.id}` },
      );
    } catch (e) {
      console.error("Refund failed", r.payment_intent_id, e);
      throw new HttpError(502, `The order was ${action === "decline" ? "declined" : "cancelled"}, but the refund didn't go through. Handed Local will refund it from Stripe. (${(e as Error).message ?? ""})`);
    }
    await must(admin().from("requests").update({ payment_status: "refunded" }).eq("id", r.id));
  } else if ((action === "decline" || action === "cancel") && r.payment_intent_id
      && (r.payment_status === "awaiting" || r.payment_status === "authorized")) {
    try {
      await stripe().paymentIntents.cancel(r.payment_intent_id, {}, { idempotencyKey: `cancel-${r.id}` });
    } catch (e) {
      console.error("Couldn't release card hold", r.payment_intent_id, e); // it expires on its own within 7 days
    }
    await must(admin().from("requests").update({ payment_status: "canceled" }).eq("id", r.id));
  }
  return json({ ok: true });
});

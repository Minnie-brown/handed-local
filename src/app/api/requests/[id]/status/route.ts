// Move a request along (accept, decline, ready, handed over, cancel) and keep the card in step:
// handed over charges the held card; decline or cancel releases the hold.
import { admin, caller, handle, HttpError, json, must, rpc, stripe } from "@/lib/server";

export const runtime = "nodejs";

const ACTIONS = new Set(["accept", "decline", "ready", "complete", "cancel"]);

export const POST = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { user, db } = await caller(req);
  const { id } = await ctx.params;
  const { action, reply = "" } = (await req.json()) as { action: string; reply?: string };
  if (!ACTIONS.has(action)) throw new HttpError(400, "Unknown action.");

  const r = await must(admin().from("requests")
    .select("id, buyer_id, status, payment_status, payment_intent_id, seller:sellers(owner_id)")
    .eq("id", id).maybeSingle()) as unknown as {
      id: string; buyer_id: string; status: string; payment_status: string; payment_intent_id: string | null;
      seller: { owner_id: string | null } | null;
    } | null;
  if (!r) throw new HttpError(404, "Request not found.");
  const isSeller = r.seller?.owner_id === user.id;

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
        throw new HttpError(409, "The card hold expired before hand-off, so the card wasn't charged. Collect payment in person, then tap Handed over again.");
      } else {
        throw e;
      }
    }
  }

  await rpc(db, "update_request_status", { p_request_id: id, p_action: action, p_reply: reply });

  if ((action === "decline" || action === "cancel") && r.payment_intent_id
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

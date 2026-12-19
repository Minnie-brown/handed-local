import "server-only";
import type Stripe from "stripe";
import { admin, must } from "./server";

/** Mirror a PaymentIntent's state onto its request. Safe to call more than once. */
export async function applyPaymentIntent(pi: Stripe.PaymentIntent): Promise<string | null> {
  const next =
    pi.status === "requires_capture" ? "authorized"
    : pi.status === "succeeded" ? "captured"
    : pi.status === "canceled" ? "canceled"
    : null;
  if (!next) return null;
  const r = await must(admin().from("requests").select("id, status, payment_status").eq("payment_intent_id", pi.id).maybeSingle());
  if (!r || r.payment_status === next) return r?.payment_status ?? null;
  // Never move backwards (a late "held" event must not undo a capture or release).
  const order = ["none", "awaiting", "authorized", "captured", "canceled", "refunded"];
  if (order.indexOf(next) < order.indexOf(r.payment_status)) return r.payment_status;
  await must(admin().from("requests").update({ payment_status: next }).eq("id", r.id));
  return next;
}

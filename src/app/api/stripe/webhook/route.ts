// Stripe tells us when a card is held, charged or released, and when a maker plan changes. Set up in Stripe:
// Developers -> Webhooks -> endpoint https://YOUR-SITE/api/stripe/webhook (see docs/STRIPE.md).
import type Stripe from "stripe";
import { applyPaymentIntent } from "@/lib/payments";
import { applySubscription } from "@/lib/billing";
import { json, stripe, STRIPE_WEBHOOK_SECRET } from "@/lib/server";

export const runtime = "nodejs";

export async function POST(req: Request) {
  if (!STRIPE_WEBHOOK_SECRET) return json({ error: "Webhook not configured" }, 503);
  const body = await req.text();
  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(body, req.headers.get("stripe-signature") ?? "", STRIPE_WEBHOOK_SECRET);
  } catch {
    return json({ error: "Bad signature" }, 400);
  }
  try {
    switch (event.type) {
      case "payment_intent.amount_capturable_updated":
      case "payment_intent.succeeded":
      case "payment_intent.canceled":
        await applyPaymentIntent(event.data.object as Stripe.PaymentIntent);
        break;
      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted":
        // Re-read so events that arrive out of order can't leave an old status.
        await applySubscription(await stripe().subscriptions.retrieve((event.data.object as Stripe.Subscription).id));
        break;
    }
  } catch (e) {
    console.error("Webhook handling failed", event.id, e);
    return json({ error: "Handler failed" }, 500); // Stripe will retry
  }
  return json({ received: true });
}

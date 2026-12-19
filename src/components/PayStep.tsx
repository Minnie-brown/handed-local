"use client";

import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { loadStripe } from "@stripe/stripe-js/pure";
import type { Stripe } from "@stripe/stripe-js";
import { useState } from "react";
import { STRIPE_PUBLISHABLE_KEY } from "@/lib/store-context";
import { money } from "@/lib/util";

let stripePromise: Promise<Stripe | null> | null = null;
const getStripe = () => (stripePromise ??= loadStripe(STRIPE_PUBLISHABLE_KEY));

/** Card form. The buyer pays now; a declined or cancelled order is refunded. */
export function PayStep(props: { clientSecret: string; requestId: string; totalCents: number; sellerName: string; onDone: () => Promise<void> }) {
  return (
    <Elements
      stripe={getStripe()}
      options={{
        clientSecret: props.clientSecret,
        appearance: { theme: "stripe", variables: { colorPrimary: "#e5337a", borderRadius: "12px", fontFamily: "Nunito Sans, system-ui, sans-serif" } },
      }}
    >
      <PayForm {...props} />
    </Elements>
  );
}

function PayForm({ requestId, totalCents, sellerName, onDone }: { requestId: string; totalCents: number; sellerName: string; onDone: () => Promise<void> }) {
  const stripe = useStripe();
  const elements = useElements();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function pay(e: React.FormEvent) {
    e.preventDefault();
    if (!stripe || !elements) return;
    setBusy(true);
    setErr(null);
    const { error } = await stripe.confirmPayment({
      elements,
      redirect: "if_required",
      confirmParams: { return_url: `${window.location.origin}/requests?paid=${encodeURIComponent(requestId)}` },
    });
    if (error) {
      setErr(error.message ?? "Your card couldn't be used. Try another card.");
      setBusy(false);
      return;
    }
    await onDone();
  }

  return (
    <form className="db f" onSubmit={pay}>
      <p style={{ margin: 0 }}>
        <b>{money(totalCents)}</b> will be charged to your card now. If {sellerName} declines, or you cancel before they accept, you&apos;re refunded in full.
      </p>
      <PaymentElement />
      {err && <div className="err">{err}</div>}
      <button className="btn hot" type="submit" disabled={!stripe || busy}>{busy ? "Holding payment…" : `Hold ${money(totalCents)} and send request`}</button>
    </form>
  );
}

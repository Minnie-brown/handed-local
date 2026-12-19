"use client";

import { useEffect, useState } from "react";
import { useApp } from "@/lib/store-context";
import { errorText } from "@/lib/util";

type St = { configured: boolean; connected: boolean; active: boolean; missing?: string[] };

/** Seller hub: connect a Stripe account so buyers can pay by card. */
export function PayoutsCard() {
  const { store, toast } = useApp();
  const [st, setSt] = useState<St | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const pay = store.payments;

  useEffect(() => {
    if (!pay) return;
    pay.status().then(setSt, (e) => setErr(errorText(e)));
    const q = new URLSearchParams(window.location.search).get("stripe");
    if (q) window.history.replaceState(null, "", "/hub");
  }, [pay]);

  // Not switched on yet: say exactly which Vercel settings are missing (names only).
  if (!pay || (st && !st.configured)) {
    const missing = !pay ? ["NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY"] : st?.missing ?? [];
    return (
      <div className="card f">
        <h2 className="sec" style={{ margin: 0 }}>Card payments</h2>
        <p style={{ margin: 0 }}>Card payments aren&apos;t switched on for this site yet. In Vercel → Settings → Environment Variables, add:</p>
        <ul style={{ margin: 0 }}>{missing.map((m) => <li key={m}><code>{m}</code></li>)}</ul>
        <p className="meta" style={{ margin: 0 }}>Then redeploy. Check the names are spelled exactly like this. See docs/STRIPE.md, Part 5.</p>
      </div>
    );
  }

  async function go(kind: "onboard" | "dashboard") {
    setBusy(true);
    try {
      window.location.href = kind === "onboard" ? await pay!.onboardingUrl() : await pay!.dashboardUrl();
    } catch (e) {
      toast(errorText(e));
      setBusy(false);
    }
  }

  return (
    <div className="card f">
      <h2 className="sec" style={{ margin: 0 }}>Card payments</h2>
      {err && <div className="err">{err}</div>}
      {!st && !err && <p className="meta" style={{ margin: 0 }}>Checking…</p>}
      {st && !st.connected && (
        <>
          <p style={{ margin: 0 }}>Buyers pay for every order by card in the app. They pay when they send a request, and the money goes to your bank through Stripe. When you hand an order over, you snap a photo as proof of delivery. Stripe asks for your details and the bank account for payouts. Your shop appears to buyers once this is done.</p>
          <button className="btn hot" disabled={busy} onClick={() => go("onboard")}>Set up payouts with Stripe</button>
        </>
      )}
      {st && st.connected && !st.active && (
        <>
          <p style={{ margin: 0 }}>Stripe still needs a few details before you can take cards. Your shop appears to buyers once this is done.</p>
          <button className="btn hot" disabled={busy} onClick={() => go("onboard")}>Finish Stripe setup</button>
        </>
      )}
      {st && st.active && (
        <>
          <p style={{ margin: 0 }}>You&apos;re taking card payments. Buyers pay by card when they request, and the money goes to your bank.</p>
          <button className="btn alt" disabled={busy} onClick={() => go("dashboard")}>View payouts in Stripe</button>
        </>
      )}
    </div>
  );
}

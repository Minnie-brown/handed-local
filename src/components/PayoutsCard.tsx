"use client";

import { useEffect, useState } from "react";
import { useApp } from "@/lib/store-context";
import { errorText } from "@/lib/util";

type St = { configured: boolean; connected: boolean; active: boolean };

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

  if (!pay || (st && !st.configured)) return null;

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
          <p style={{ margin: 0 }}>Let buyers pay by card when they request. Their card is held, and you&apos;re paid when you tap Handed over. Stripe asks for your details and the bank account for payouts.</p>
          <button className="btn hot" disabled={busy} onClick={() => go("onboard")}>Set up payouts with Stripe</button>
        </>
      )}
      {st && st.connected && !st.active && (
        <>
          <p style={{ margin: 0 }}>Stripe still needs a few details before you can take cards. Until then, buyers pay you at hand-off.</p>
          <button className="btn hot" disabled={busy} onClick={() => go("onboard")}>Finish Stripe setup</button>
        </>
      )}
      {st && st.active && (
        <>
          <p style={{ margin: 0 }}>You&apos;re taking card payments. New requests are paid by card and held until hand-off.</p>
          <button className="btn alt" disabled={busy} onClick={() => go("dashboard")}>View payouts in Stripe</button>
        </>
      )}
    </div>
  );
}

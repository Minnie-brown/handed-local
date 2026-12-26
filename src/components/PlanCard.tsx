"use client";

import { useEffect, useState } from "react";
import { niceDate } from "@/lib/plan";
import { FREE_MONTHS, PLAN_PRICE, SALE_FEE_PERCENT } from "@/lib/pricing";
import { useApp } from "@/lib/store-context";
import type { Seller } from "@/lib/types";
import { errorText } from "@/lib/util";

/** Seller hub: where the shop stands with the jury and the Maker plan. */
export function PlanCard({ s }: { s: Seller }) {
  const { store, toast } = useApp();
  const [busy, setBusy] = useState(false);
  const billing = store.billing;

  // Back from Stripe Checkout: pull the new plan in right away.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("plan") !== "done") return;
    window.history.replaceState(null, "", "/hub");
    toast("Thanks! Your Maker plan is set up.");
    billing?.sync().catch(() => {});
  }, [billing, toast]);

  async function go(kind: "checkout" | "portal") {
    if (!billing) return;
    setBusy(true);
    try {
      window.location.href = kind === "checkout" ? await billing.checkoutUrl() : await billing.portalUrl();
    } catch (e) {
      toast(errorText(e));
      setBusy(false);
    }
  }

  const trialLeft = s.trialEndsAt ? new Date(s.trialEndsAt).getTime() > Date.now() : false;
  const until = niceDate(s.trialEndsAt);
  const off = !billing && <p className="meta" style={{ margin: 0 }}>{store.mode === "demo" ? "Demo mode: billing is off." : "Billing turns on once Stripe is set up for this site."}</p>;
  const start = (label: string) => (
    <>
      <button className="btn" disabled={busy || !billing} onClick={() => go("checkout")}>{label}</button>
      {off}
    </>
  );
  const manage = <button className="btn alt" disabled={busy || !billing} onClick={() => go("portal")}>Manage plan</button>;

  let tone = "ok";
  let title = "";
  let body: React.ReactNode = null;
  let action: React.ReactNode = null;

  if (s.reviewStatus === "pending") {
    tone = "wait";
    title = "Your application is being reviewed";
    body = <>Your shop isn&apos;t visible to buyers yet. While you wait, add photos, items and your pickup hours so you&apos;re ready to go. Your {FREE_MONTHS} free months start the day you&apos;re approved.</>;
  } else if (s.reviewStatus === "rejected") {
    tone = "bad";
    title = "Your application wasn't approved";
    body = <>{s.reviewNote ? <>Note from Handed Local: &ldquo;{s.reviewNote}&rdquo;</> : "Your shop isn't visible to buyers."}</>;
  } else if (store.mode === "live" && !s.acceptsCards) {
    tone = "wait";
    title = "One more step: set up payouts";
    body = "Buyers pay for every order by card in the app, so your shop appears once you finish Set up payouts with Stripe in the Card payments box below.";
  } else if (s.planStatus === "exempt") {
    title = "Founding shop";
    body = "Your shop is on the map with no monthly plan.";
  } else if (s.planStatus === "active") {
    title = "Maker plan active";
    body = `${PLAN_PRICE} a month, plus ${SALE_FEE_PERCENT}% of each sale. Your shop is on the map.`;
    action = manage;
  } else if (s.planStatus === "trialing") {
    title = `Free until ${until}`;
    body = `Your card is saved. The Maker plan starts on ${until}: ${PLAN_PRICE} a month plus ${SALE_FEE_PERCENT}% of each sale.`;
    action = manage;
  } else if (s.planStatus === "past_due") {
    tone = "bad";
    title = "Your last plan payment didn't go through";
    body = "Update your card to keep your shop on the map.";
    action = manage;
  } else if (trialLeft) {
    tone = s.planStatus === "canceled" ? "wait" : "ok";
    title = `Free until ${until}`;
    body = s.planStatus === "canceled"
      ? `Your plan is cancelled. Your shop stays on the map until ${until}.`
      : `Add a card now so your shop stays on the map after that. You won't be charged until ${until}, then it's ${PLAN_PRICE} a month plus ${SALE_FEE_PERCENT}% of each sale. Cancel any time.`;
    action = start(s.planStatus === "canceled" ? "Restart my plan" : "Add a card");
  } else {
    tone = "bad";
    title = "Your free months have ended";
    body = `Your shop is hidden from buyers. Start the Maker plan (${PLAN_PRICE} a month) to show it again.`;
    action = start("Start the Maker plan");
  }

  return (
    <div className={`card plan ${tone}`}>
      <div>
        <h2 className="sec" style={{ margin: 0 }}>{title}</h2>
        <p style={{ margin: "4px 0 0" }}>{body}</p>
      </div>
      {action && <div className="plan-act">{action}</div>}
    </div>
  );
}

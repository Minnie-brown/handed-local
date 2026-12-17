"use client";

import Link from "next/link";
import { useState } from "react";
import { ProductArt } from "./ProductArt";
import { useApp } from "@/lib/store-context";
import type { RequestView, StatusAction } from "@/lib/types";
import { errorText, fmtDate, money } from "@/lib/util";

const LABEL = {
  pending: "Waiting for maker",
  accepted: "Accepted",
  ready: "Ready",
  completed: "Completed",
  declined: "Declined",
  cancelled: "Cancelled",
} as const;

const PAY_BUYER: Record<string, string> = {
  awaiting: "Payment not finished. Cancel this and send a new request to try again.",
  authorized: "Card held. You're charged when the maker hands it over.",
  captured: "Paid by card.",
  canceled: "Card hold released. You weren't charged.",
};
const PAY_SELLER: Record<string, string> = {
  authorized: "Paid by card and held. You're paid when you tap Handed over.",
  captured: "Paid by card.",
  canceled: "Card hold released. Collect payment in person if you hand it over.",
};

export function RequestCard({ r, forSeller }: { r: RequestView; forSeller: boolean }) {
  const { store, toast } = useApp();
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const p = r.product;
  const total = r.itemPriceCents * r.qty + r.feeCents;
  const saved = Math.max(0, p.shipCents - r.feeCents);

  async function act(a: StatusAction) {
    setBusy(true);
    try {
      await store.setStatus(r.id, a, msg);
      if (a === "accept") toast(`Accepted. ${r.buyerName} now sees your ${r.method === "pickup" ? "pickup spot" : "drop-off plan"}.`);
      if (a === "decline") toast("Declined. The buyer has been told.");
    } catch (e) {
      toast(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  let acts: React.ReactNode = null;
  if (forSeller) {
    if (r.status === "pending")
      acts = (
        <div className="acts">
          <input placeholder="Message to buyer (optional)" aria-label="Message to buyer" value={msg} onChange={(e) => setMsg(e.target.value)} />
          <button className="btn ok" disabled={busy} onClick={() => act("accept")}>Accept</button>
          <button className="btn no" disabled={busy} onClick={() => act("decline")}>Decline</button>
        </div>
      );
    else if (r.status === "accepted")
      acts = (
        <div className="acts">
          <button className="btn" disabled={busy} onClick={() => act("ready")}>
            {r.method === "pickup" ? "Mark ready for pickup" : "Mark out for drop-off"}
          </button>
        </div>
      );
    else if (r.status === "ready")
      acts = (
        <div className="acts">
          <button className="btn ok" disabled={busy} onClick={() => act("complete")}>Handed over</button>
        </div>
      );
  } else if (r.status === "pending") {
    acts = (
      <div className="acts">
        <button className="btn alt" disabled={busy} onClick={() => act("cancel")}>Cancel request</button>
      </div>
    );
  }

  return (
    <article className="card req">
      <ProductArt kind={p.artKind} color={p.artColor} bg={p.artBg} imageUrl={p.imageUrl} />
      <div>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
          <b>{p.name}{r.qty > 1 ? ` × ${r.qty}` : ""}</b>
          <span className={`st ${r.status}`}>{LABEL[r.status]}</span>
        </div>
        <div className="meta">
          {forSeller ? <>{r.buyerName} · {r.buyerTown} · </> : <><Link href={`/shop/${r.sellerSlug}`}>{r.sellerName}</Link> · </>}
          {r.method === "pickup" ? "Pickup" : "Drop-off"} · {fmtDate(r.date)} · {r.slot}
        </div>
        <div className="meta">
          {money(total)} total{r.feeCents ? ` incl. ${money(r.feeCents)} drop-off` : ""} · saves about {money(saved)} vs shipping
        </div>
        {forSeller && r.method === "dropoff" && r.dropoffAddress && r.status !== "declined" && r.status !== "cancelled" && (
          <div className="note"><b>Drop-off at:</b> {r.dropoffAddress}</div>
        )}
        {r.paymentStatus !== "none" && (forSeller ? PAY_SELLER : PAY_BUYER)[r.paymentStatus] && (
          <div className="note"><b>Payment:</b> {(forSeller ? PAY_SELLER : PAY_BUYER)[r.paymentStatus]}</div>
        )}
        {forSeller && r.paymentStatus === "none" && r.status !== "declined" && r.status !== "cancelled" && (
          <div className="meta">Buyer pays you at hand-off.</div>
        )}
        {r.note && <div className="note"><b>{forSeller ? "Buyer" : "You"}:</b> {r.note}</div>}
        {r.sellerReply && <div className="note"><b>{forSeller ? "You" : r.sellerName}:</b> {r.sellerReply}</div>}
        {!forSeller && r.method === "pickup" && (r.status === "accepted" || r.status === "ready") && (
          <div className="note"><b>Pickup spot:</b> {r.pickupAddress || "The maker will message you the exact spot."}</div>
        )}
        {acts}
      </div>
    </article>
  );
}

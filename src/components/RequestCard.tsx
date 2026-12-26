"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ProductArt } from "./ProductArt";
import { useApp } from "@/lib/store-context";
import type { RequestView, StatusAction } from "@/lib/types";
import { errorText, fmtDate, money } from "@/lib/util";
import { shrinkPhoto } from "@/lib/image";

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
  refunded: "Refunded to your card. It can take 5 to 10 days to show.",
};
const PAY_SELLER: Record<string, string> = {
  authorized: "Paid by card and held. You're paid when you take the hand-off photo.",
  captured: "Paid by card. The money goes to your bank through Stripe.",
  canceled: "Card hold released. The buyer wasn't charged.",
  refunded: "Refunded to the buyer.",
};

export function RequestCard({ r, forSeller }: { r: RequestView; forSeller: boolean }) {
  const { store, toast } = useApp();
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const p = r.product;
  const total = r.itemPriceCents * r.qty + r.feeCents;
  const saved = Math.max(0, p.shipCents - r.feeCents);

  const camera = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [handoffUrl, setHandoffUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!r.handoffPhotoPath) return;
    let live = true;
    store.handoffPhotoUrl(r.handoffPhotoPath).then((u) => live && setHandoffUrl(u), () => {});
    return () => { live = false; };
  }, [store, r.handoffPhotoPath]);

  // Hand-off: the photo is taken, saved, and the buyer's card is charged, all in one step.
  async function handOver(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    const url = URL.createObjectURL(file);
    setPreview(url);
    try {
      const photo = await shrinkPhoto(file, 1600, 0.8);
      await store.setStatus(r.id, "complete", "", photo);
      toast(r.paymentStatus === "authorized" ? `Handed over! ${r.buyerName}'s card has been charged.` : "Handed over! The photo is saved as proof of delivery.");
    } catch (e) {
      toast(errorText(e));
      setPreview(null);
    } finally {
      URL.revokeObjectURL(url);
      setBusy(false);
      if (camera.current) camera.current.value = "";
    }
  }

  async function act(a: StatusAction) {
    setBusy(true);
    try {
      await store.setStatus(r.id, a, msg);
      if (a === "accept") toast(`Accepted. ${r.buyerName} now sees your ${r.method === "pickup" ? "pickup spot" : "drop-off plan"}.`);
      if (a === "decline") toast(r.paymentStatus === "captured" ? "Declined. The buyer has been told and refunded." : "Declined. The buyer has been told.");
      if (a === "cancel") toast(r.paymentStatus === "captured" ? "Cancelled. Your payment is being refunded." : "Cancelled.");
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
    else if (r.status === "accepted" || r.status === "ready")
      acts = (
        <>
          <div className="acts">
            {r.status === "accepted" && (
              <button className="btn alt" disabled={busy} onClick={() => act("ready")}>
                {r.method === "pickup" ? "Mark ready for pickup" : "Mark out for drop-off"}
              </button>
            )}
            <button className="btn" disabled={busy} onClick={() => camera.current?.click()}>
              {busy && preview ? "Saving photo…" : "Take hand-off photo"}
            </button>
            <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={(e) => handOver(e.target.files?.[0])} />
          </div>
          <p className="meta" style={{ margin: "4px 0 0" }}>
            {`When you hand it over, snap a photo of the ${r.method === "pickup" ? "item at your pickup spot or with the buyer" : "item at their door"}. It's saved as proof of delivery${r.paymentStatus === "authorized" ? ", charges the buyer's held card," : ""} and finishes the order.`}
          </p>
          {preview && <img className="handoff-photo" src={preview} alt="Hand-off photo being saved" />}
        </>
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
      <div className="req-head">
        <ProductArt kind={p.artKind} color={p.artColor} bg={p.artBg} imageUrl={p.imageUrl} />
        <div>
          <b className="req-title">{p.name}{r.qty > 1 ? ` × ${r.qty}` : ""}</b>
          <span className={`st ${r.status}`}>{LABEL[r.status]}</span>
        </div>
      </div>
      <div className="req-body">
        <ul className="facts">
          <li>
            <span className="k">{forSeller ? "Buyer" : "Maker"}</span>
            <span>{forSeller ? <>{r.buyerName}, {r.buyerTown}</> : <Link href={`/shop/${r.sellerSlug}`}>{r.sellerName}</Link>}</span>
          </li>
          <li>
            <span className="k">{r.method === "pickup" ? "Pickup" : "Drop-off"}</span>
            <span>{fmtDate(r.date)}, {r.slot}</span>
          </li>
          <li>
            <span className="k">Total</span>
            <span>
              <b>{money(total)}</b>
              {r.feeCents ? ` (includes ${money(r.feeCents)} drop-off)` : ""}
              {saved > 0 ? <span className="save-note"> · saves about {money(saved)} on shipping</span> : null}
            </span>
          </li>
          {forSeller && (r.platformFeeCents ?? 0) > 0 && (
            <li>
              <span className="k">You get</span>
              <span>
                <b>{money(total - (r.platformFeeCents ?? 0))}</b> after the {money(r.platformFeeCents ?? 0)} Handed Local fee
              </span>
            </li>
          )}
        </ul>
        {forSeller && r.method === "dropoff" && r.dropoffAddress && r.status !== "declined" && r.status !== "cancelled" && (
          <div className="note"><b>Drop-off at:</b> {r.dropoffAddress}</div>
        )}
        {r.paymentStatus !== "none" && (forSeller ? PAY_SELLER : PAY_BUYER)[r.paymentStatus] && (
          <div className="note"><b>Payment:</b> {(forSeller ? PAY_SELLER : PAY_BUYER)[r.paymentStatus]}</div>
        )}
        {r.note && <div className="note"><b>{forSeller ? "Buyer" : "You"}:</b> {r.note}</div>}
        {r.sellerReply && <div className="note"><b>{forSeller ? "You" : r.sellerName}:</b> {r.sellerReply}</div>}
        {!forSeller && r.method === "pickup" && (r.status === "accepted" || r.status === "ready") && (
          <div className="note"><b>Pickup spot:</b> {r.pickupAddress || "The maker will message you the exact spot."}</div>
        )}
        {r.status === "completed" && r.handoffPhotoPath && (
          <figure className="handoff">
            {handoffUrl ? (
              <a href={handoffUrl} target="_blank" rel="noreferrer"><img className="handoff-photo" src={handoffUrl} alt="Hand-off photo" /></a>
            ) : (
              <div className="handoff-photo" aria-hidden />
            )}
            <figcaption className="meta">Hand-off photo{r.handoffAt ? `, ${new Date(r.handoffAt).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}` : ""}</figcaption>
          </figure>
        )}
        {acts}
      </div>
    </article>
  );
}

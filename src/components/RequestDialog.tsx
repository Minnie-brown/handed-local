"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { ProductArt } from "./ProductArt";
import { isLive, paymentsOn, useApp } from "@/lib/store-context";
import type { Method, Product, Seller, Viewer } from "@/lib/types";
import { canDrop, dayOf, dropFeeCents, errorText, miles, money, nextDay, today } from "@/lib/util";

// Loaded only when a buyer actually pays by card, so Stripe's script never loads otherwise.
const PayStep = dynamic(() => import("./PayStep").then((m) => m.PayStep), { ssr: false });

export function RequestDialog({
  seller: s, product: p, viewer, onClose,
}: {
  seller: Seller;
  product: Product;
  viewer: Viewer;
  onClose: () => void;
}) {
  const { store, area, toast } = useApp();
  const ref = useRef<HTMLDialogElement>(null);
  const d = miles(area, s);
  const dr = canDrop(s, d);
  const fee = dr ? dropFeeCents(s, d) : 0;
  const town = area.label.split(",")[0];

  const [method, setMethod] = useState<Method | "">(s.offersPickup ? "pickup" : dr ? "dropoff" : "");
  const [qty, setQty] = useState(1);
  const [date, setDate] = useState(s.offersPickup && s.pickupDays.length ? nextDay(s.pickupDays) : today(1));
  const [slot, setSlot] = useState("");
  const [addr, setAddr] = useState("");
  const [name, setName] = useState(viewer.displayName === "You" ? "" : viewer.displayName);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [pay, setPay] = useState<{ requestId: string; clientSecret: string } | null>(null);
  const byCard = paymentsOn && s.acceptsCards;
  const maxDate = byCard ? today(6) : today(90);

  useEffect(() => {
    ref.current?.showModal();
  }, []);

  const slots = method === "pickup" ? (s.pickupHours ? s.pickupHours.split(" · ") : ["Any time"]) : ["Morning", "Afternoon", "Evening"];
  useEffect(() => setSlot(slots[0]), [method]); // eslint-disable-line react-hooks/exhaustive-deps

  const tooFar = date > maxDate;
  const badDay = method === "pickup" && s.pickupDays.length > 0 && !s.pickupDays.includes(dayOf(date || today(1)));
  const f = method === "dropoff" ? fee : 0;
  const q = Math.max(1, qty || 1);
  const ship = p.shipCents;
  const sampleOnly = (isLive && (s.isSample || !s.ownerId)) || !s.isOpen;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!method) return;
    if (method === "dropoff" && !addr.trim()) {
      setErr("Add where to drop it off.");
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      const res = await store.createRequest({
        productId: p.id, qty: q, method, date, slot, note: note.trim(),
        buyerName: name.trim(), buyerTown: town, buyerLat: area.lat, buyerLng: area.lng,
        dropoffAddress: addr.trim(),
      });
      if (res.clientSecret) {
        setPay({ requestId: res.requestId, clientSecret: res.clientSecret });
        return;
      }
      sent();
    } catch (e) {
      setErr(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  function sent() {
      onClose();
      toast(
        store.mode === "demo" ? (
          <>Request sent to {s.name}. To try the maker side, open <Link href="/hub">Seller hub</Link>.</>
        ) : (
          <>Request sent to {s.name}. You&apos;ll see their reply in <Link href="/requests">My requests</Link>.</>
        ),
      );
  }

  return (
    <dialog ref={ref} onClose={onClose}>
      <div className="dh">
        <ProductArt kind={p.artKind} color={p.artColor} bg={p.artBg} imageUrl={p.imageUrl} />
        <div>
          <h3>{p.name}</h3>
          <div style={{ color: "var(--mute)" }}>{s.name} · {d.toFixed(1)} mi away</div>
        </div>
        <button className="x" aria-label="Close" onClick={onClose}>×</button>
      </div>
      {pay ? (
        <PayStep
          clientSecret={pay.clientSecret}
          requestId={pay.requestId}
          totalCents={p.priceCents * q + f}
          sellerName={s.name}
          onDone={async () => {
            await store.payments?.sync(pay.requestId).catch(() => {});
            sent();
          }}
        />
      ) : !viewer.signedIn ? (
        <div className="db f">
          <p style={{ margin: 0 }}>Sign in to send {s.name} a request. It takes a minute, and it lets the maker reply to you.</p>
          <Link className="btn hot" href={`/login?next=/shop/${s.slug}`}>Sign in or create an account</Link>
        </div>
      ) : (
        <form className="db f" onSubmit={submit}>
          {sampleOnly && <div className="err">This shop isn&apos;t taking requests yet. Check back soon.</div>}
          {!method && <div className="card empty">{s.name} doesn&apos;t reach {town} yet and has no pickup. Try a closer area.</div>}
          <div className="opt">
            <label>
              <input type="radio" name="m" value="pickup" disabled={!s.offersPickup} checked={method === "pickup"} onChange={() => setMethod("pickup")} />
              <b>Pickup</b>
              <span className="meta">{s.offersPickup ? `Free · ${s.pickupHours}` : "Not offered"}</span>
            </label>
            <label>
              <input type="radio" name="m" value="dropoff" disabled={!dr} checked={method === "dropoff"} onChange={() => setMethod("dropoff")} />
              <b>Drop-off</b>
              <span className="meta">{dr ? `${money(fee)} to your door` : s.offersDropoff ? `Only within ${s.dropoffMiles} mi` : "Not offered"}</span>
            </label>
          </div>
          <div className="row">
            <label>Quantity<input type="number" min={1} max={20} value={qty} onChange={(e) => setQty(+e.target.value)} /></label>
            <label>Date<input type="date" min={today()} max={maxDate} value={date} onChange={(e) => setDate(e.target.value)} /></label>
          </div>
          {tooFar && <p className="meta" style={{ margin: 0, color: "var(--no)" }}>Card payments can be held for up to 6 days. Pick a date by {maxDate}.</p>}
          {badDay && <p className="meta" style={{ margin: 0, color: "var(--no)" }}>{s.name} does pickups on {s.pickupDays.join(", ")}. Pick one of those days.</p>}
          <label>
            Time
            <select value={slot} onChange={(e) => setSlot(e.target.value)}>
              {slots.map((x) => <option key={x}>{x}</option>)}
            </select>
          </label>
          {method === "dropoff" && (
            <label>
              Drop-off address (only this maker sees it)
              <input autoComplete="street-address" placeholder={`12 Maple Ave, ${town}`} value={addr} onChange={(e) => setAddr(e.target.value)} />
            </label>
          )}
          <label>
            Your name
            <input autoComplete="given-name" placeholder="First name and last initial" value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label>
            Note to maker
            <textarea rows={2} placeholder="Size, color, gift wrap…" value={note} onChange={(e) => setNote(e.target.value)} />
          </label>
          <div className="sum">
            <div><span>{p.name} × {q}</span><span>{money(p.priceCents * q)}</span></div>
            <div><span>{method === "dropoff" ? "Drop-off" : "Pickup"}</span><span>{f ? money(f) : "Free"}</span></div>
            <div><b>Total</b><b>{money(p.priceCents * q + f)}</b></div>
            <div className="save"><span>You skip shipping of about {money(ship)}</span><span>save {money(Math.max(0, ship - f))}</span></div>
          </div>
          <p className="meta" style={{ margin: 0 }}>
            {byCard
              ? "Next, your card is held (not charged). You're only charged when the maker hands it over. Card requests can be up to 6 days out."
              : "Pay the maker at hand-off. The maker has to accept before anything is final."}
          </p>
          {err && <div className="err">{err}</div>}
          <button className="btn hot" type="submit" disabled={!method || badDay || tooFar || busy || sampleOnly}>
            {busy ? "Sending…" : byCard ? "Continue to payment" : `Send request to ${s.name}`}
          </button>
        </form>
      )}
    </dialog>
  );
}

"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { PayoutsCard } from "@/components/PayoutsCard";
import { PlanCard } from "@/components/PlanCard";
import { PhotoPicker } from "@/components/PhotoPicker";
import { ShopAvatar } from "@/components/ShopAvatar";
import { ProductArt } from "@/components/ProductArt";
import { RequestCard } from "@/components/RequestCard";
import { CATEGORIES } from "@/lib/sample-data";
import { useApp, useLoad } from "@/lib/store-context";
import { DAYS, type Seller } from "@/lib/types";
import { dropFeeCents, errorText, money } from "@/lib/util";

const HUB_KEY = "handedLocal.hubShop";
const TAB_KEY = "handedLocal.hubTab";
type Tab = "requests" | "items" | "shop";
const TABS: [Tab, string][] = [["requests", "Requests"], ["items", "Items"], ["shop", "Shop settings"]];

export default function HubPage() {
  const { store } = useApp();
  const [pick, setPick] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("requests");
  useEffect(() => {
    setPick(localStorage.getItem(HUB_KEY));
    // Coming back from Stripe lands on the payouts card.
    const params = new URLSearchParams(window.location.search);
    if (params.get("stripe")) setTab("shop");
    else {
      const t = sessionStorage.getItem(TAB_KEY) as Tab | null;
      if (t && TABS.some(([id]) => id === t)) setTab(t);
    }
  }, []);
  const pickTab = (t: Tab) => {
    setTab(t);
    sessionStorage.setItem(TAB_KEY, t);
  };

  const { data, error } = useLoad(async (s) => {
    const viewer = await s.getViewer();
    const shops = viewer.signedIn ? await s.myShops() : [];
    const shop = shops.find((x) => x.id === pick) ?? shops.find((x) => x.slug === "lulily-designs") ?? shops[0] ?? null;
    const requests = shop ? await s.shopRequests(shop.id) : [];
    const address = shop ? await s.privatePickupAddress(shop.id) : "";
    return { viewer, shops, shop, requests, address };
  }, [pick]);

  if (error) return <div className="err">{error}</div>;
  if (!data) return <div className="card loading">Loading your shop…</div>;
  if (!data.viewer.signedIn)
    return <div className="card empty"><Link href="/login?next=/hub">Sign in</Link> to manage your shop.</div>;
  if (!data.shop)
    return (
      <div className="card empty">
        You&apos;re signed in as {data.viewer.email ?? data.viewer.displayName}, and this account doesn&apos;t have a shop yet.{" "}
        {store.mode === "live" && <>If you&apos;re the owner of an existing shop, it still needs to be linked to this email (see docs/SETUP.md, &quot;Claiming the LULILY Designs shop&quot;). </>}
        Or <Link href="/join">apply as a maker</Link> to start a new shop.
      </div>
    );

  const s = data.shop;
  const rs = data.requests;
  const g = (sts: string[]) => rs.filter((r) => sts.includes(r.status));
  const done = g(["accepted", "ready", "completed"]);
  const skipped = done.reduce((t, r) => t + r.product.shipCents, 0);
  const sales = g(["completed"]).reduce((t, r) => t + r.itemPriceCents * r.qty + r.feeCents, 0);
  const past = g(["completed", "declined", "cancelled"]);

  const pending = g(["pending"]);
  const upcoming = g(["accepted", "ready"]);

  return (
    <>
      <div className="ctl">
        {store.mode === "demo" ? (
          <label>
            You&apos;re signed in as
            <select
              value={s.id}
              onChange={(e) => {
                setPick(e.target.value);
                localStorage.setItem(HUB_KEY, e.target.value);
              }}
            >
              {data.shops.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
          </label>
        ) : (
          <h2 className="sec" style={{ margin: 0 }}>{s.name}</h2>
        )}
        <Link className="btn alt push" href={`/shop/${s.slug}`}>{s.isOpen ? "View my public shop" : "Preview my shop"}</Link>
      </div>
      <PlanCard s={s} />
      <div className="stats">
        <div className={pending.length ? "hl" : ""}><b>{pending.length}</b><span>new requests to answer</span></div>
        <div><b>{upcoming.length}</b><span>upcoming hand-offs</span></div>
        <div><b>{s.views}</b><span>shop views</span></div>
        <div><b>{money(sales > 0 ? sales : skipped)}</b><span>{sales > 0 ? "handed over" : "shipping your buyers skipped"}</span></div>
      </div>
      <div className="tabs" role="tablist">
        {TABS.map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? "on" : ""} onClick={() => pickTab(id)}>
            {label}
            {id === "requests" && pending.length ? <span className="n">{pending.length}</span> : null}
          </button>
        ))}
      </div>

      {tab === "requests" && (
        <div className="panel" role="tabpanel">
          <section className="group">
            <h2>New requests</h2>
            {pending.map((r) => <RequestCard key={r.id} r={r} forSeller />)}
            {!pending.length && <div className="card empty">You&apos;re all caught up.</div>}
          </section>
          <section className="group">
            <h2>Upcoming hand-offs</h2>
            {upcoming.map((r) => <RequestCard key={r.id} r={r} forSeller />)}
            {!upcoming.length && <div className="card empty">Nothing scheduled.</div>}
          </section>
          {past.length > 0 && (
            <section className="group">
              <h2>Past</h2>
              {past.map((r) => <RequestCard key={r.id} r={r} forSeller />)}
            </section>
          )}
        </div>
      )}

      {tab === "items" && (
        <div className="panel" role="tabpanel">
          <Items key={`items-${s.id}`} s={s} />
        </div>
      )}

      {tab === "shop" && (
        <div className="panel" role="tabpanel">
          <ShopPhoto key={`photo-${s.id}`} s={s} />
          <Settings key={s.id} s={s} address={data.address} />
          {store.mode === "live" && <PayoutsCard />}
        </div>
      )}
    </>
  );
}

function Settings({ s, address }: { s: Seller; address: string }) {
  const { store, toast } = useApp();
  const [v, setV] = useState({
    offersPickup: s.offersPickup,
    pickupArea: s.pickupArea,
    pickupAddress: address,
    pickupDays: s.pickupDays,
    pickupHours: s.pickupHours,
    offersDropoff: s.offersDropoff,
    dropoffMiles: s.dropoffMiles || 5,
    dropoffBase: s.dropoffBaseCents / 100,
    dropoffPer: s.dropoffPerMileCents / 100,
  });
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<typeof v>) => setV((o) => ({ ...o, ...patch }));
  const example = dropFeeCents({ ...s, dropoffBaseCents: Math.round(v.dropoffBase * 100), dropoffPerMileCents: Math.round(v.dropoffPer * 100) }, 5);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await store.updateSettings(s.id, {
        offersPickup: v.offersPickup,
        pickupArea: v.pickupArea.trim(),
        pickupAddress: v.pickupAddress.trim(),
        pickupDays: v.pickupDays,
        pickupHours: v.pickupHours.trim(),
        offersDropoff: v.offersDropoff,
        dropoffMiles: v.dropoffMiles,
        dropoffBaseCents: Math.round((v.dropoffBase || 0) * 100),
        dropoffPerMileCents: Math.round((v.dropoffPer || 0) * 100),
      });
      toast("Settings saved. Buyers see the new hours and range right away.");
    } catch (err) {
      toast(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card f" onSubmit={save}>
      <h2 className="sec" style={{ margin: 0 }}>How you hand things over</h2>
      <div className="subhead" style={{ borderTop: 0, paddingTop: 0 }}>Pickup</div>
      <label className="chk"><input type="checkbox" checked={v.offersPickup} onChange={(e) => set({ offersPickup: e.target.checked })} /> Offer pickup</label>
      <label>Pickup area (everyone sees this)<input value={v.pickupArea} onChange={(e) => set({ pickupArea: e.target.value })} placeholder="Porch pickup near Main St" /></label>
      <label>Exact pickup address (only buyers you accept see this)<input value={v.pickupAddress} onChange={(e) => set({ pickupAddress: e.target.value })} placeholder="12 Maple Ave, side door" /></label>
      <div>
        <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 4 }}>Pickup days</div>
        <div className="days">
          {DAYS.map((d) => (
            <label key={d}>
              <input
                type="checkbox"
                checked={v.pickupDays.includes(d)}
                onChange={(e) => set({ pickupDays: e.target.checked ? DAYS.filter((x) => x === d || v.pickupDays.includes(x)) : v.pickupDays.filter((x) => x !== d) })}
              />
              {d}
            </label>
          ))}
        </div>
      </div>
      <label>Pickup hours shown to buyers<input value={v.pickupHours} onChange={(e) => set({ pickupHours: e.target.value })} placeholder="Sat 10am–2pm" /></label>
      <div className="subhead">Drop-off</div>
      <label className="chk"><input type="checkbox" checked={v.offersDropoff} onChange={(e) => set({ offersDropoff: e.target.checked })} /> Offer drop-off</label>
      <label>Drop-off range: <span>{v.dropoffMiles} mi</span><input type="range" min={1} max={25} value={v.dropoffMiles} onChange={(e) => set({ dropoffMiles: +e.target.value })} /></label>
      <div className="row">
        <label>Base fee ($)<input type="number" min={0} step={0.5} value={v.dropoffBase} onChange={(e) => set({ dropoffBase: +e.target.value })} /></label>
        <label>Per mile ($)<input type="number" min={0} step={0.1} value={v.dropoffPer} onChange={(e) => set({ dropoffPer: +e.target.value })} /></label>
      </div>
      <p className="meta" style={{ margin: 0 }}>Example: a buyer 5 miles away pays <b>{money(example)}</b> for drop-off.</p>
      <button className="btn" type="submit" disabled={busy}>{busy ? "Saving…" : "Save settings"}</button>
    </form>
  );
}

function Items({ s }: { s: Seller }) {
  const { store, toast } = useApp();
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [cat, setCat] = useState(s.categories[0] ?? CATEGORIES[0]);
  const [photo, setPhoto] = useState<string | null>(null);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const cents = Math.round(parseFloat(price) * 100);
    if (!name.trim() || !(cents > 0)) {
      toast("Add a name and a price for the item.");
      return;
    }
    try {
      await store.addProduct(s.id, { name: name.trim(), priceCents: cents, category: cat, imageUrl: photo });
      setName("");
      setPrice("");
      setPhoto(null);
      toast("Item added to your shop.");
    } catch (err) {
      toast(errorText(err));
    }
  }

  return (
    <div className="card f">
      <h2 className="sec" style={{ margin: 0 }}>Your items</h2>
      <div className="items">
        {s.products.map((p) => (
          <div key={p.id} className={`item ${p.isActive ? "" : "off"}`}>
            <ProductArt kind={p.artKind} color={p.artColor} bg={p.artBg} imageUrl={p.imageUrl} />
            <div><b>{p.name}</b><div className="meta">{money(p.priceCents)}{p.isActive ? "" : " · hidden"}</div></div>
            <div className="acts2">
              <PhotoPicker
                sellerId={s.id}
                label={p.imageUrl ? "Change photo" : "Add photo"}
                onUploaded={async (url) => {
                  await store.setProductPhoto(p.id, url);
                  toast("Photo added.");
                }}
              />
              <button className="btn alt small" onClick={() => store.setProductActive(p.id, !p.isActive).catch((e) => toast(errorText(e)))}>
                {p.isActive ? "Hide" : "Show"}
              </button>
            </div>
          </div>
        ))}
      </div>
      <div className="subhead">Add a new item</div>
      <form className="f" onSubmit={add}>
        <div className="row">
          <label>New item<input value={name} onChange={(e) => setName(e.target.value)} placeholder="Teacup candle" /></label>
          <label>Price ($)<input type="number" min={1} step={0.01} value={price} onChange={(e) => setPrice(e.target.value)} placeholder="20" /></label>
        </div>
        <div className="newphoto">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {photo && <img src={photo} alt="" />}
          <PhotoPicker sellerId={s.id} label={photo ? "Change photo" : "Add a photo (optional)"} onUploaded={setPhoto} />
        </div>
        <label>Category<select value={cat} onChange={(e) => setCat(e.target.value)}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></label>
        <button className="btn" type="submit">Add item</button>
      </form>
    </div>
  );
}

function ShopPhoto({ s }: { s: Seller }) {
  const { store, toast } = useApp();
  return (
    <div className="card f">
      <h2 className="sec" style={{ margin: 0 }}>Shop photo</h2>
      <div className="shopphoto">
        <ShopAvatar s={s} size={72} />
        <PhotoPicker
          sellerId={s.id}
          label={s.photoUrl ? "Change shop photo" : "Add a shop photo"}
          className="btn alt"
          onUploaded={async (url) => {
            await store.setShopPhoto(s.id, url);
            toast("Shop photo updated. Buyers see it on the map list and your shop page.");
          }}
        />
        {s.photoUrl && (
          <button className="btn alt small" onClick={() => store.setShopPhoto(s.id, null).catch((e) => toast(errorText(e)))}>Remove</button>
        )}
      </div>
      <p className="meta" style={{ margin: 0 }}>A logo, your workspace, or you with your work. It shows on the map list and your shop page.</p>
    </div>
  );
}

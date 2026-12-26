"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CATEGORIES, TOWNS } from "@/lib/sample-data";
import { useApp, useLoad } from "@/lib/store-context";
import { errorText } from "@/lib/util";
import { FREE_MONTHS, PLAN_PRICE, SALE_FEE_PERCENT } from "@/lib/pricing";

// Shops appear on the map near their town center, nudged a little, so a maker's
// home is never pinpointed. The exact pickup address is set separately and kept private.
const jitter = () => (Math.random() - 0.5) * 0.012;

export default function JoinPage() {
  const { store, toast } = useApp();
  const router = useRouter();
  const { data } = useLoad(async (s) => ({ viewer: await s.getViewer(), shops: s.mode === "live" ? await s.myShops() : [] }));
  const [f, setF] = useState({ name: "", town: TOWNS[0][0], category: CATEGORIES[0] as string, bio: "", item: "", price: "20", pickup: true, drop: true, links: "", process: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const set = (p: Partial<typeof f>) => setF((o) => ({ ...o, ...p }));

  if (!data) return <div className="card loading">Loading…</div>;
  if (!data.viewer.signedIn)
    return (
      <div className="card empty auth">
        <p>First, create a free account. Then tell us about your work.</p>
        <Link className="btn hot" href="/login?next=/join&mode=signup">Create an account</Link>
      </div>
    );
  if (data.shops.length)
    return <div className="card empty">You already have a shop. <Link href="/hub">Open your Seller hub</Link>.</div>;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const t = TOWNS.find((x) => x[0] === f.town)!;
    const cents = Math.round(parseFloat(f.price) * 100);
    if (!(cents > 0)) return setErr("Add a price for your first item.");
    setBusy(true);
    setErr(null);
    try {
      const s = await store.createShop({
        name: f.name.trim(), town: t[0], lat: t[1] + jitter(), lng: t[2] + jitter(),
        category: f.category, bio: f.bio.trim(), firstItemName: f.item.trim(),
        firstItemPriceCents: cents, offersPickup: f.pickup, offersDropoff: f.drop,
        links: f.links.trim(), process: f.process.trim(),
      });
      if (store.mode === "demo") localStorage.setItem("handedLocal.hubShop", s.id);
      router.push("/hub");
      toast("Application sent! Add photos and set your pickup hours while we review your shop.");
    } catch (e) {
      setErr(errorText(e));
      setBusy(false);
    }
  }

  return (
    <form className="card f auth" onSubmit={submit}>
      <h2 className="sec" style={{ margin: 0 }}>Apply to sell</h2>
      <p style={{ margin: 0 }}>Handed Local is juried: every shop is handmade and reviewed before it appears to buyers. We usually reply within a few days.</p>
      <p className="meta" style={{ margin: 0 }}>Once you&apos;re approved, your first {FREE_MONTHS} months are completely free (no plan, no sale fees). After that it&apos;s {PLAN_PRICE} a month, plus {SALE_FEE_PERCENT}% of each sale. <Link href="/how-it-works">See how it works</Link>.</p>
      <label>Shop name<input required maxLength={80} value={f.name} onChange={(e) => set({ name: e.target.value })} placeholder="Your shop name" /></label>
      <div className="row">
        <label>Town<select value={f.town} onChange={(e) => set({ town: e.target.value })}>{TOWNS.map((t) => <option key={t[0]}>{t[0]}</option>)}</select></label>
        <label>What you make<select value={f.category} onChange={(e) => set({ category: e.target.value })}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></label>
      </div>
      <label>Short description<input maxLength={600} value={f.bio} onChange={(e) => set({ bio: e.target.value })} placeholder="Hand-poured candles in vintage teacups" /></label>
      <div className="row">
        <label>First item<input required maxLength={120} value={f.item} onChange={(e) => set({ item: e.target.value })} placeholder="Teacup candle" /></label>
        <label>Price ($)<input type="number" min={1} step={0.01} required value={f.price} onChange={(e) => set({ price: e.target.value })} /></label>
      </div>
      <label>Where can we see your work?<input maxLength={400} value={f.links} onChange={(e) => set({ links: e.target.value })} placeholder="Instagram, Etsy, website, or a market you sell at" /></label>
      <label>Tell us how you make your pieces<textarea required minLength={20} maxLength={1500} rows={4} value={f.process} onChange={(e) => set({ process: e.target.value })} placeholder="What you make, the materials you use, and which parts you make by hand" /></label>
      <label className="chk"><input type="checkbox" checked={f.pickup} onChange={(e) => set({ pickup: e.target.checked })} /> I&apos;ll offer pickup</label>
      <label className="chk"><input type="checkbox" checked={f.drop} onChange={(e) => set({ drop: e.target.checked })} /> I&apos;ll drop off within 5 miles</label>
      <p className="meta" style={{ margin: 0 }}>Your pin shows your town, not your address. You&apos;ll add the exact pickup spot in your Seller hub, and only buyers you accept will see it.</p>
      {err && <div className="err">{err}</div>}
      <button className="btn hot" type="submit" disabled={busy}>{busy ? "Sending…" : "Send my application"}</button>
    </form>
  );
}

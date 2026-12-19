"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AreaPicker } from "@/components/AreaPicker";
import { MakerMap } from "@/components/MakerMap";
import { ProductArt } from "@/components/ProductArt";
import { ShopAvatar } from "@/components/ShopAvatar";
import { CATEGORIES } from "@/lib/sample-data";
import { isLive, useApp, useLoad } from "@/lib/store-context";
import type { Seller } from "@/lib/types";
import { canDrop, dropFeeCents, miles, money } from "@/lib/util";

type Mode = "any" | "pickup" | "dropoff";
const FILTER_KEY = "handedLocal.filters";
const RADII = [5, 10, 15, 25];
const CAT_ICON: Record<string, string> = {
  All: "✨", Apparel: "👕", Jewelry: "💍", Home: "🏡", "Candles & soap": "🕯️", "Art & paper": "🎨", Kids: "🧸", "Food & honey": "🍯",
};
// Saved filters from before may hold any number; snap up to the nearest choice.
const snap = (r: number) => RADII.find((x) => x >= r) ?? RADII[RADII.length - 1];

export default function BrowsePage() {
  const { area } = useApp();
  const router = useRouter();
  const { data: sellers, error } = useLoad((s) => s.listSellers());
  const [radius, setRadius] = useState(10);
  const [cat, setCat] = useState("All");
  const [q, setQ] = useState("");
  const [mode, setMode] = useState<Mode>("any");
  const [sel, setSel] = useState<string | null>(null);

  useEffect(() => {
    try {
      const f = JSON.parse(localStorage.getItem(FILTER_KEY) || "null");
      if (f) {
        setRadius(snap(f.radius ?? 10));
        setCat(f.cat ?? "All");
        setMode(f.mode ?? "any");
      }
    } catch {}
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem(FILTER_KEY, JSON.stringify({ radius, cat, mode }));
    } catch {}
  }, [radius, cat, mode]);

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (sellers ?? [])
      .map((s) => ({ s, d: miles(area, s) }))
      .filter(({ s, d }) => {
        if (cat !== "All" && !s.categories.includes(cat)) return false;
        if (mode === "pickup" && !s.offersPickup) return false;
        if (mode === "dropoff" && !canDrop(s, d)) return false;
        if (needle && !`${s.name} ${s.town} ${s.bio} ${s.products.map((p) => p.name).join(" ")}`.toLowerCase().includes(needle)) return false;
        return true;
      })
      .sort((a, b) => a.d - b.d);
  }, [sellers, area, cat, mode, q]);
  const inRange = list.filter((x) => x.d <= radius);
  const visible = useMemo(() => new Set(inRange.map((x) => x.s.id)), [inRange]);

  const select = (id: string) => {
    setSel(id);
    document.querySelector(`[data-shop="${id}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  };

  const near = area.label.split(",")[0];

  return (
    <>
      <div className="finder">
        <label className="search">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input type="search" aria-label="Search makers and items" placeholder="Search candles, earrings, a town…" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <div className="opts">
          <AreaPicker />
          <label>
            Distance
            <select value={radius} onChange={(e) => setRadius(+e.target.value)}>
              {RADII.map((r) => <option key={r} value={r}>Within {r} miles</option>)}
            </select>
          </label>
          <label>
            How you get it
            <select value={mode} onChange={(e) => setMode(e.target.value as Mode)}>
              <option value="any">Pickup or drop-off</option>
              <option value="pickup">I&apos;ll pick it up</option>
              <option value="dropoff">Drop it off to me</option>
            </select>
          </label>
        </div>
        <div className="chips" role="group" aria-label="Category">
          {["All", ...CATEGORIES].map((c) => (
            <button key={c} className={`chip ${cat === c ? "on" : ""}`} aria-pressed={cat === c} onClick={() => setCat(c)}>
              <span aria-hidden="true">{CAT_ICON[c] ?? ""}</span> {c}
            </button>
          ))}
        </div>
      </div>
      {error && <div className="err" style={{ marginBottom: 12 }}>{error}</div>}
      <div className="results-head">
        <h2>
          {!sellers && !error ? "Finding makers…" : `${inRange.length} maker${inRange.length === 1 ? "" : "s"} within ${radius} miles of ${near}`}
        </h2>
      </div>
      <div className="grid">
        <div className="list">
          {!sellers && !error ? (
            <div className="card loading">Finding makers near you…</div>
          ) : inRange.length ? (
            inRange.map(({ s, d }) => (
              <SellerCard key={s.id} s={s} d={d} selected={sel === s.id} onHover={() => setSel(s.id)} onOpen={() => router.push(`/shop/${s.slug}`)} />
            ))
          ) : (
            <div className="card parcel nomakers">
              <svg width="72" height="60" viewBox="0 0 72 60" aria-hidden="true"><path d="M6 20 36 8l30 12v30L36 58 6 50z" fill="#d9bd92" /><path d="M6 20l30 12 30-12M36 32v26" stroke="#a7834f" strokeWidth="2" fill="none" /><path d="M21 14l30 12v9" stroke="var(--hot)" strokeWidth="6" fill="none" /></svg>
              <h3>{sellers?.length ? "No makers match that yet" : "Makers are moving in"}</h3>
              <p>
                {sellers?.length
                  ? "Try a bigger distance, another category, or clear your search."
                  : "Handed Local is just opening. New shops show up here as soon as they're approved."}
              </p>
              <div className="acts" style={{ justifyContent: "center" }}>
                {sellers?.length ? (
                  <button className="btn" onClick={() => { setRadius(RADII[RADII.length - 1]); setCat("All"); setMode("any"); setQ(""); }}>Show every maker</button>
                ) : null}
                <Link className={sellers?.length ? "btn alt" : "btn"} href="/join">Make things? Apply to sell</Link>
              </div>
            </div>
          )}
          {list.length > inRange.length && (
            <p className="meta">
              {list.length - inRange.length} more farther away.{" "}
              <button className="btn alt small" onClick={() => setRadius(RADII[RADII.length - 1])}>Show all</button>
            </p>
          )}
          <div className="card promo parcel">
            <h3>Make things? Get found by neighbors.</h3>
            <p style={{ margin: "6px 0 12px" }}>List your shop, set your pickup hours and how far you&apos;ll drive, and show up for buyers nearby.</p>
            <Link className="btn" href="/join">
              Apply as a maker
            </Link>
          </div>
        </div>
        <div className="mapbox">
          <MakerMap center={area} radius={radius} sellers={sellers ?? []} visible={visible} selected={sel} onSelect={select} />
          <div className="maplegend">Pins show the neighborhood. The exact spot is shared after a maker accepts.</div>
        </div>
      </div>
      <section className="steps" aria-labelledby="steps-h">
        <h2 id="steps-h">How Handed Local works</h2>
        <ol>
          <li><span className="num">1</span><b>Find a maker nearby</b><span>Browse handmade shops in your town and pick something you love.</span></li>
          <li><span className="num">2</span><b>Request and pay</b><span>Choose pickup or drop-off and a day. You pay securely by card.</span></li>
          <li><span className="num">3</span><b>Get it handed over</b><span>Grab it from their porch or get it at your door. No boxes, no shipping.</span></li>
        </ol>
        <Link className="btn alt" href="/how-it-works">More about how it works</Link>
      </section>
    </>
  );
}

function SellerCard({ s, d, selected, onHover, onOpen }: { s: Seller; d: number; selected: boolean; onHover: () => void; onOpen: () => void }) {
  const dr = canDrop(s, d);
  return (
    <article
      className={`card seller ${selected ? "sel" : ""}`}
      data-shop={s.id}
      tabIndex={0}
      onMouseEnter={onHover}
      onClick={onOpen}
      onKeyDown={(e) => e.key === "Enter" && onOpen()}
    >
      <ShopAvatar s={s} />
      <div>
        <h3>{s.name}</h3>
        <div className="meta">📍 {s.town}, {d.toFixed(1)} miles away</div>
        {s.offersPickup && s.pickupHours ? <div className="meta">🕒 Pickup {s.pickupHours}</div> : null}
        <div className="tags">
          {s.offersPickup && <span className="tag">Pickup</span>}
          {dr ? (
            <span className="tag d">Drops off to you · {money(dropFeeCents(s, d))}</span>
          ) : s.offersDropoff ? (
            <span className="tag x">Drop-off within {s.dropoffMiles} mi</span>
          ) : null}
          {isLive && s.isSample && <span className="tag x">Sample shop</span>}
        </div>
        <div className="thumbs">
          {s.products.filter((p) => p.isActive).slice(0, 4).map((p) => (
            <ProductArt key={p.id} kind={p.artKind} color={p.artColor} bg={p.artBg} imageUrl={p.imageUrl} />
          ))}
        </div>
        <span className="go">See items →</span>
      </div>
    </article>
  );
}

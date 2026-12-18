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
        setRadius(f.radius ?? 10);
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

  return (
    <>
      <div className="ctl">
        <AreaPicker />
        <label>
          Within <span>{radius} mi</span>
          <input type="range" min={2} max={25} step={1} value={radius} onChange={(e) => setRadius(+e.target.value)} style={{ width: 150 }} />
        </label>
        <label className="grow">
          Search
          <input type="search" placeholder="Candles, earrings, Red Bank…" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <label>
          How you get it
          <select value={mode} onChange={(e) => setMode(e.target.value as Mode)}>
            <option value="any">Pickup or drop-off</option>
            <option value="pickup">Pickup only</option>
            <option value="dropoff">Drops off to me</option>
          </select>
        </label>
      </div>
      <div className="chips" style={{ marginBottom: 14 }}>
        {["All", ...CATEGORIES].map((c) => (
          <button key={c} className={`chip ${cat === c ? "on" : ""}`} onClick={() => setCat(c)}>
            {c}
          </button>
        ))}
      </div>
      {error && <div className="err" style={{ marginBottom: 12 }}>{error}</div>}
      <div className="grid">
        <div className="mapbox">
          <MakerMap center={area} radius={radius} sellers={sellers ?? []} visible={visible} selected={sel} onSelect={select} />
          <div className="maplegend">
            <span>
              {inRange.length} maker{inRange.length === 1 ? "" : "s"} within {radius} mi
            </span>
            <span>Pins show the neighborhood. Exact spot is shared after a maker accepts.</span>
          </div>
        </div>
        <div className="list">
          {!sellers && !error ? (
            <div className="card loading">Finding makers near you…</div>
          ) : inRange.length ? (
            inRange.map(({ s, d }) => (
              <SellerCard key={s.id} s={s} d={d} selected={sel === s.id} onHover={() => setSel(s.id)} onOpen={() => router.push(`/shop/${s.slug}`)} />
            ))
          ) : (
            <div className="card empty">No makers match within {radius} miles. Try a wider radius or another category.</div>
          )}
          {list.length > inRange.length && (
            <p className="meta">{list.length - inRange.length} more match farther away. Widen the radius to see them.</p>
          )}
          <div className="card" style={{ background: "var(--plum)", color: "#fff", border: 0 }}>
            <h3 style={{ fontSize: 22, color: "var(--pink)" }}>Make things? Get found by neighbors.</h3>
            <p style={{ margin: "6px 0 10px" }}>List your shop, set pickup hours and how far you&apos;ll drive, and show up on this map for buyers nearby.</p>
            <Link className="btn" href="/join" style={{ background: "var(--pink)", color: "var(--plum)" }}>
              Join as a maker
            </Link>
          </div>
        </div>
      </div>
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
        <div className="meta">
          {s.town} · {d.toFixed(1)} mi away{s.pickupHours ? ` · ${s.pickupHours}` : ""}
        </div>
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
      </div>
    </article>
  );
}

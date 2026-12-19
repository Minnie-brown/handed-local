"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ProductArt } from "@/components/ProductArt";
import { RequestDialog } from "@/components/RequestDialog";
import { ShopAvatar } from "@/components/ShopAvatar";
import { useApp, useLoad } from "@/lib/store-context";
import type { Product } from "@/lib/types";
import { canDrop, dropFeeCents, miles, money } from "@/lib/util";

export default function ShopPage() {
  const { slug } = useParams<{ slug: string }>();
  const { store, area } = useApp();
  const { data, error } = useLoad(async (s) => ({ seller: await s.getSeller(slug), viewer: await s.getViewer() }), [slug]);
  const [req, setReq] = useState<Product | null>(null);
  const s = data?.seller;
  const back = <Link className="back" href="/">← All makers near {area.label.split(",")[0]}</Link>;

  useEffect(() => {
    if (s?.id) store.recordView(s.id).catch(() => {});
  }, [s?.id, store]);

  if (error) return <>{back}<div className="err">{error}</div></>;
  if (!data) return <>{back}<div className="card loading">Loading shop…</div></>;
  if (!s) return <>{back}<div className="card empty">That shop isn&apos;t here.</div></>;

  const d = miles(area, s);
  const dr = canDrop(s, d);
  const items = s.products.filter((p) => p.isActive);

  return (
    <>
      {back}
      {!s.isOpen && <div className="preview">Preview: buyers can&apos;t see this shop yet. It appears on the map once it&apos;s approved and on a free month or the Maker plan.</div>}
      <div className="shophead parcel card">
        <div>
          <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
            <ShopAvatar s={s} size={72} />
            <div>
              <h2>{s.name}</h2>
              <div className="meta">📍 {s.town} · {d.toFixed(1)} mi from you</div>
            </div>
          </div>
          <p>{s.bio}</p>
        </div>
        <div className="how">
          <div>
            <b>🏡 {s.offersPickup ? "Pickup" : "No pickup"}</b>
            {s.offersPickup ? <>{s.pickupArea}{s.pickupArea && <br />}{s.pickupHours}</> : "This maker only drops off."}
          </div>
          <div>
            <b>🚗 {s.offersDropoff ? "Drop-off" : "No drop-off"}</b>
            {s.offersDropoff
              ? dr
                ? `To your door for ${money(dropFeeCents(s, d))} (within ${s.dropoffMiles} mi)`
                : `Only within ${s.dropoffMiles} mi. You're ${d.toFixed(1)} mi away.`
              : "Pickup only."}
          </div>
        </div>
      </div>
      <h2 className="sec">Items {items.length ? <span className="meta">({items.length})</span> : null}</h2>
      <div className="prods">
        {items.map((p) => (
          <div className="prod" key={p.id}>
            <ProductArt kind={p.artKind} color={p.artColor} bg={p.artBg} imageUrl={p.imageUrl} alt={p.name} />
            <div className="in">
              <h4>{p.name}</h4>
              <div className="meta">Skips about {money(p.shipCents)} shipping</div>
              <div className="buy">
                <span className="price">{money(p.priceCents)}</span>
                <button className="btn small" onClick={() => setReq(p)}>Request</button>
              </div>
            </div>
          </div>
        ))}
        {!items.length && <div className="card empty">No items listed yet.</div>}
      </div>
      {req && <RequestDialog seller={s} product={req} viewer={data.viewer} onClose={() => setReq(null)} />}
    </>
  );
}

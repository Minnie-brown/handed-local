"use client";

import Link from "next/link";
import { useEffect } from "react";
import { RequestCard } from "@/components/RequestCard";
import { useApp, useLoad } from "@/lib/store-context";
import { money } from "@/lib/util";

export default function MyRequestsPage() {
  const { store } = useApp();
  const { data, error } = useLoad(async (s) => ({ viewer: await s.getViewer(), mine: await s.myRequests() }));
  const unseen = data?.mine.some((r) => !r.buyerSeen);

  // Coming back from a card check that needed a redirect (rare): record the hold.
  useEffect(() => {
    const paid = new URLSearchParams(window.location.search).get("paid");
    if (paid) store.payments?.sync(paid).catch(() => {});
  }, [store]);

  useEffect(() => {
    if (unseen) {
      const t = setTimeout(() => store.markMyRequestsSeen().catch(() => {}), 1500);
      return () => clearTimeout(t);
    }
  }, [unseen, store]);

  if (error) return <div className="err">{error}</div>;
  if (!data) return <div className="card loading">Loading your requests…</div>;
  if (!data.viewer.signedIn)
    return (
      <div className="card empty">
        <Link href="/login?next=/requests">Sign in</Link> to see your pickup and drop-off requests.
      </div>
    );

  const mine = data.mine;
  const live = mine.filter((r) => r.status !== "declined" && r.status !== "cancelled");
  const saved = live.reduce((t, r) => t + Math.max(0, r.product.shipCents - r.feeCents), 0);

  return (
    <>
      <div className="stats">
        <div><b>{mine.length}</b><span>local requests</span></div>
        <div><b>{money(saved)}</b><span>saved on shipping so far</span></div>
        <div><b>{new Set(mine.map((r) => r.sellerId)).size}</b><span>makers you&apos;ve met</span></div>
      </div>
      <div className="list">
        {mine.length ? (
          mine.map((r) => <RequestCard key={r.id} r={r} forSeller={false} />)
        ) : (
          <div className="card parcel nomakers">
            <h3>Nothing on the way yet</h3>
            <p>When you request something from a maker, you&apos;ll follow it here, from &quot;waiting for the maker&quot; to &quot;handed over&quot;.</p>
            <Link className="btn" href="/">Find a maker nearby</Link>
          </div>
        )}
      </div>
    </>
  );
}

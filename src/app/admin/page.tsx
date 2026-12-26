"use client";

import Link from "next/link";
import { useState } from "react";
import { AdminTwoStep } from "@/components/AdminTwoStep";
import { niceDate, shopIsOpen } from "@/lib/plan";
import { useApp, useLoad } from "@/lib/store-context";
import type { AdminShop, ReviewStatus } from "@/lib/types";
import { errorText } from "@/lib/util";

const PLAN_LABEL: Record<string, string> = {
  none: "Free months, no card yet", trialing: "Free months, card saved", active: "Paying",
  past_due: "Payment failed", canceled: "Cancelled", exempt: "Founding shop (no plan)",
};

export default function AdminPage() {
  const { data, error } = useLoad(async (s) => {
    const viewer = await s.getViewer();
    return { viewer, shops: viewer.isAdmin ? await s.listAllShops() : [] };
  });
  const [tab, setTab] = useState<ReviewStatus>("pending");

  if (error) return <div className="err">{error}</div>;
  if (!data) return <div className="card loading">Loading…</div>;
  if (!data.viewer.signedIn) return <div className="card empty"><Link href="/login?next=/admin">Sign in</Link> to review shops.</div>;
  if (data.viewer.adminNeedsCode) return <AdminTwoStep />;
  if (!data.viewer.isAdmin)
    return <div className="card empty">This page is for Handed Local admins. See docs/SETUP.md, &quot;Make yourself an admin&quot;.</div>;

  const count = (st: ReviewStatus) => data.shops.filter((x) => x.reviewStatus === st).length;
  const list = data.shops.filter((x) => x.reviewStatus === tab);
  return (
    <>
      <div className="chips" style={{ marginBottom: 14 }}>
        {(["pending", "approved", "rejected"] as const).map((t) => (
          <button key={t} className={`chip ${tab === t ? "on" : ""}`} onClick={() => setTab(t)}>
            {t === "pending" ? "Waiting for review" : t === "approved" ? "Approved" : "Not approved"} ({count(t)})
          </button>
        ))}
      </div>
      <div className="list">
        {list.map((x) => <Review key={x.id} x={x} />)}
        {!list.length && <div className="card empty">{tab === "pending" ? "No applications waiting. You're all caught up." : "None yet."}</div>}
      </div>
    </>
  );
}

function Review({ x }: { x: AdminShop }) {
  const { store, toast } = useApp();
  const [note, setNote] = useState(x.reviewNote);
  const [busy, setBusy] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);

  async function remove() {
    setBusy(true);
    try {
      const problems = await store.removeShop(x.id);
      toast(problems.length ? `${x.name} was removed. ${problems.join(" ")}` : `${x.name} was removed completely.`);
    } catch (e) {
      toast(errorText(e));
      setBusy(false);
    }
  }

  async function decide(d: ReviewStatus) {
    setBusy(true);
    try {
      await store.reviewShop(x.id, d, note.trim());
      toast(d === "approved" ? `${x.name} is approved and on the map.` : d === "rejected" ? `${x.name} was not approved.` : `${x.name} is back to waiting.`);
    } catch (e) {
      toast(errorText(e));
    }
    setBusy(false);
  }

  const open = shopIsOpen(x.reviewStatus, x.planStatus, x.trialEndsAt, x.acceptsCards);
  return (
    <div className="card review">
      <div className="top">
        <h3>{x.name}</h3>
        <span className={`st ${x.reviewStatus}`}>{x.reviewStatus === "pending" ? "Waiting" : x.reviewStatus === "approved" ? "Approved" : "Not approved"}</span>
        <Link className="btn alt small" href={`/shop/${x.slug}`} style={{ marginLeft: "auto" }}>Preview shop</Link>
      </div>
      <dl>
        <dt>Town</dt><dd>{x.town}</dd>
        <dt>Makes</dt><dd>{x.categories.join(", ")} · {x.productCount} item{x.productCount === 1 ? "" : "s"}</dd>
        {x.ownerEmail && <><dt>Email</dt><dd><a href={`mailto:${x.ownerEmail}`}>{x.ownerEmail}</a></dd></>}
        {x.bio && <><dt>About</dt><dd>{x.bio}</dd></>}
        <dt>Their work</dt><dd>{x.links || "Not given"}</dd>
        <dt>How they make it</dt><dd>{x.process || "Not given"}</dd>
        {x.reviewStatus === "approved" && (
          <>
            <dt>Plan</dt>
            <dd>
              {PLAN_LABEL[x.planStatus]}
              {x.trialEndsAt && x.planStatus !== "exempt" ? ` · free until ${niceDate(x.trialEndsAt)}` : ""}
              {open ? "" : " · hidden from buyers"}
            </dd>
            <dt>Payouts</dt>
            <dd>{x.acceptsCards ? "Set up with Stripe" : "Not set up yet (shop stays hidden until they are)"}</dd>
          </>
        )}
      </dl>
      <div className="acts">
        <input value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} placeholder="Note to the maker (shown in their Seller hub)" />
        {x.reviewStatus !== "approved" && <button className="btn ok" disabled={busy} onClick={() => decide("approved")}>Approve</button>}
        {x.reviewStatus !== "rejected" && <button className="btn no" disabled={busy} onClick={() => decide("rejected")}>Don&apos;t approve</button>}
        {x.reviewStatus !== "pending" && <button className="btn alt" disabled={busy} onClick={() => decide("pending")}>Move back to waiting</button>}
        {!confirmRemove && <button className="btn no" disabled={busy} onClick={() => setConfirmRemove(true)}>Remove shop…</button>}
      </div>
      {confirmRemove && (
        <div className="note remove-confirm" role="alert">
          <p style={{ margin: "0 0 8px" }}>
            <b>Remove {x.name} completely?</b> This deletes the shop, its {x.productCount} item{x.productCount === 1 ? "" : "s"}, its photos,
            its application and its order history, and cancels its Maker plan. It can&apos;t be undone. The maker&apos;s account stays, so they can still
            shop as a buyer, and their Stripe payout account stays theirs.
          </p>
          <div className="acts">
            <button className="btn" disabled={busy} onClick={remove}>{busy ? "Removing…" : "Yes, remove forever"}</button>
            <button className="btn alt" disabled={busy} onClick={() => setConfirmRemove(false)}>Keep shop</button>
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { isLive, useApp, useLoad } from "@/lib/store-context";
import { LogoMark } from "./Logo";

const HEROES: Record<string, [React.ReactNode, string]> = {
  "/": [<>Handmade from <span>down the street</span></>, "Find makers near you. Pick it up on their porch or have it dropped at your door, with no shipping fees."],
  "/requests": [<>My <span>requests</span></>, "Every pickup and drop-off you've asked for, and what the maker said."],
  "/hub": [<>Seller <span>hub</span></>, "Answer requests, manage your items, and set how you hand things over."],
  "/join": [<>Sell on <span>Handed Local</span></>, "List your shop, set your pickup hours and how far you'll drive, and get found by buyers nearby."],
  "/how-it-works": [<>How <span>it works</span></>, "A local marketplace for handmade goods. No shipping, just neighbors."],
  "/admin": [<>Review <span>shops</span></>, "Approve makers before their shops appear to buyers. Approval starts their free months."],
  "/login": [<>Welcome <span>in</span></>, "Sign in to send requests to makers, or to run your shop."],
};

export function Header() {
  const path = usePathname();
  const router = useRouter();
  const { store } = useApp();
  const [open, setOpen] = useState(false);
  const { data } = useLoad(async (s) => {
    const viewer = await s.getViewer();
    if (!viewer.signedIn) return { viewer, unseen: 0, pending: 0, hasShop: false, toReview: 0 };
    const [mine, shops] = await Promise.all([s.myRequests(), s.myShops()]);
    const unseen = mine.filter((r) => !r.buyerSeen).length;
    // In demo mode you can act as any shop, so only count LULILY's requests.
    const shop = s.mode === "demo" ? shops.find((x) => x.slug === "lulily-designs") : shops[0];
    const pending = shop ? (await s.shopRequests(shop.id)).filter((r) => r.status === "pending").length : 0;
    const toReview = viewer.isAdmin ? (await s.listAllShops()).filter((x) => x.reviewStatus === "pending").length : 0;
    return { viewer, unseen, pending, toReview, hasShop: shops.length > 0 };
  });

  // Close the phone menu whenever the page changes.
  useEffect(() => setOpen(false), [path]);

  const on = (p: string) => (p === "/" ? path === "/" || path.startsWith("/shop") : path.startsWith(p));
  const hero = HEROES[path];
  const signedIn = !!data?.viewer.signedIn;

  // Buyers see "Find makers" and "My requests". Makers also see "Seller hub".
  // Everyone else gets a "Sell here" link to join.
  const links: [string, string, number][] = [["/", "Find makers", 0]];
  if (signedIn) links.push(["/requests", "My requests", data?.unseen ?? 0]);
  if (data?.hasShop) links.push(["/hub", "Seller hub", data?.pending ?? 0]);
  links.push(["/how-it-works", "How it works", 0]);
  if (data?.viewer.isAdmin || data?.viewer.adminNeedsCode) links.push(["/admin", "Review shops", data.toReview]);
  const badge = (data?.unseen ?? 0) + (data?.pending ?? 0) + (data?.toReview ?? 0);

  const nav = (
    <nav aria-label="Main">
      {links.map(([href, label, n]) => (
        <Link key={href} href={href} className={on(href) ? "on" : ""} aria-current={on(href) ? "page" : undefined}>
          {label}
          {n ? <span className="n" aria-label={`${n} new`}>{n}</span> : null}
        </Link>
      ))}
    </nav>
  );

  const account = (
    <div className="userbox">
      {!data?.hasShop && <Link className="join" href="/join">Apply to sell</Link>}
      {isLive &&
        (signedIn ? (
          <>
            <span title={data!.viewer.email ?? undefined}>{data!.viewer.displayName}</span>
            <button
              onClick={async () => {
                await store.signOut();
                router.push("/");
              }}
            >
              Sign out
            </button>
          </>
        ) : (
          <Link href="/login">Sign in</Link>
        ))}
    </div>
  );

  return (
    <>
      <header>
        {!isLive && (
          <div className="banner">
            Demo mode: sample data saved only in this browser. See <a href="https://github.com/Minnie-brown/handed-local/blob/main/docs/SETUP.md">SETUP.md</a> to connect a real database.
          </div>
        )}
        <div className="bar">
          <Link className="logo" href="/" aria-label="Handed Local home">
            <LogoMark size={36} />
            <b>Handed <i>Local</i></b>
          </Link>
          {nav}
          {account}
          <button className="menubtn" aria-expanded={open} aria-controls="menu" onClick={() => setOpen((o) => !o)}>
            {open ? "Close" : "Menu"}
            {!open && badge ? <span className="n">{badge}</span> : null}
          </button>
        </div>
        <div className="menu" id="menu" hidden={!open}>
          {nav}
          {account}
        </div>
      </header>
      {hero && (
        <div className="hero">
          <div className="hero-in">
            <div>
              <h1>{hero[0]}</h1>
              <p>{hero[1]}</p>
            </div>
            {path === "/" && (
              <div className="label" aria-hidden="true">
                <div className="lr"><b>FROM</b><span>A maker near you</span></div>
                <div className="lr"><b>TO</b><span>Your porch or theirs</span></div>
                <div className="stamp">Handed over · No shipping</div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}

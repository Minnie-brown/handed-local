"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { isLive, useApp, useLoad } from "@/lib/store-context";
import { LogoMark } from "./Logo";

const HEROES: Record<string, [React.ReactNode, string]> = {
  "/": [<>Handmade from <span>down the street</span></>, "Find makers near you, then pick it up on their porch or have it dropped at your door. No shipping fees, no boxes, and you meet the person who made it."],
  "/requests": [<>Your <span>local orders</span></>, "Every pickup and drop-off you've requested, with the maker's reply."],
  "/hub": [<>Seller <span>hub</span></>, "Accept or decline local requests, and set when and how far you'll hand things over."],
  "/join": [<>Make things? <span>Get found</span></>, "Apply to list your handmade shop. Once approved, you show up on the map for buyers nearby."],
  "/how-it-works": [<>How <span>it works</span></>, "A local marketplace for handmade goods. No shipping, just neighbors."],
  "/admin": [<>Review <span>shops</span></>, "Approve makers before their shops appear to buyers. Approval starts their free months."],
  "/login": [<>Welcome <span>in</span></>, "Sign in to send requests to makers, or to run your shop."],
};

export function Header() {
  const path = usePathname();
  const router = useRouter();
  const { store } = useApp();
  const { data } = useLoad(async (s) => {
    const viewer = await s.getViewer();
    if (!viewer.signedIn) return { viewer, unseen: 0, pending: 0, toReview: 0 };
    const [mine, shops] = await Promise.all([s.myRequests(), s.myShops()]);
    const unseen = mine.filter((r) => !r.buyerSeen).length;
    // In demo mode you can act as any shop, so only count LULILY's requests.
    const shop = s.mode === "demo" ? shops.find((x) => x.slug === "lulily-designs") : shops[0];
    const pending = shop ? (await s.shopRequests(shop.id)).filter((r) => r.status === "pending").length : 0;
    const toReview = viewer.isAdmin ? (await s.listAllShops()).filter((x) => x.reviewStatus === "pending").length : 0;
    return { viewer, unseen, pending, toReview };
  });

  const on = (p: string) => (p === "/" ? path === "/" || path.startsWith("/shop") : path.startsWith(p));
  const hero = HEROES[path];
  const links: [string, string, number][] = [
    ["/", "Find makers", 0],
    ["/requests", "My requests", data?.unseen ?? 0],
    ["/hub", "Seller hub", data?.pending ?? 0],
    ["/how-it-works", "How it works", 0],
  ];
  if (data?.viewer.isAdmin) links.push(["/admin", "Review shops", data.toReview]);

  return (
    <header>
      {!isLive && (
        <div className="banner">
          Demo mode: sample data saved only in this browser. See <a href="https://github.com/Minnie-brown/handed-local/blob/main/docs/SETUP.md">SETUP.md</a> to connect a real database.
        </div>
      )}
      <div className="bar">
        <Link className="logo" href="/">
          <LogoMark />
          <span>
            <b>Handed <i>Local</i></b>
            <br />
            <small>Handmade, handed over</small>
          </span>
        </Link>
        <nav>
          {links.map(([href, label, n]) => (
            <Link key={href} href={href} className={on(href) ? "on" : ""}>
              {label}
              {n ? <span className="n">{n}</span> : null}
            </Link>
          ))}
        </nav>
        {isLive && (
          <div className="userbox">
            {data?.viewer.signedIn ? (
              <>
                <span>{data.viewer.displayName}</span>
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
            )}
          </div>
        )}
      </div>
      {hero && (
        <div className="hero">
          <h1>{hero[0]}</h1>
          <p>{hero[1]}</p>
        </div>
      )}
    </header>
  );
}

"use client";

import Link from "next/link";
import { isLive, useApp } from "@/lib/store-context";

export function Footer() {
  const { store, toast } = useApp();
  return (
    <footer>
      <div className="bar">
        <span>
          {isLive
            ? "Pay the maker at hand-off. Exact pickup spots are shared only after a maker accepts."
            : "Demo mode. The buyers and requests are sample data. Nothing is charged or sent."}
        </span>
        <Link href="/how-it-works">How it works and pricing</Link>
        {store.resetDemo && (
          <button
            className="btn alt"
            style={{ marginLeft: "auto" }}
            onClick={() => {
              store.resetDemo?.();
              toast("Demo data reset.");
            }}
          >
            Reset demo data
          </button>
        )}
      </div>
    </footer>
  );
}

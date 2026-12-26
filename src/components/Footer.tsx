"use client";

import Link from "next/link";
import { isLive, useApp } from "@/lib/store-context";

export function Footer() {
  const { store, toast } = useApp();
  return (
    <footer>
      <div className="bar">
        <div className="links">
          <Link href="/">Find makers</Link>
          <Link href="/how-it-works">How it works and pricing</Link>
          <Link href="/join">Apply to sell</Link>
        </div>
        {store.resetDemo && (
          <button
            className="btn alt small"
            style={{ marginLeft: "auto" }}
            onClick={() => {
              store.resetDemo?.();
              toast("Demo data reset.");
            }}
          >
            Reset demo data
          </button>
        )}
        <p className="fine">
          {isLive
            ? "Exact pickup spots are shared only after a maker accepts your request."
            : "Demo mode. The buyers and requests are sample data. Nothing is charged or sent."}
        </p>
        <p className="fine made-by">
          © {new Date().getFullYear()} Handed Local. Created by{" "}
          <a href="https://lulilydesigns.com" target="_blank" rel="noopener noreferrer">LULILY</a>.
        </p>
      </div>
    </footer>
  );
}

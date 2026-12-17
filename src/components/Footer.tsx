"use client";

import { isLive, useApp } from "@/lib/store-context";

export function Footer() {
  const { store, toast } = useApp();
  return (
    <footer>
      <div className="bar">
        <span>
          {isLive
            ? "Pay the maker at hand-off. Exact pickup spots are shared only after a maker accepts."
            : "Demo mode. All makers, buyers and requests are sample data except LULILY Designs, shown as an example shop. Nothing is charged or sent."}
        </span>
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

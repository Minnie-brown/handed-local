"use client";

// Simple illustrated map (ported from the prototype). It draws makers around
// the buyer's area with distance rings. A real street map (Mapbox) can replace
// this later without changing the rest of the app.

import { useEffect, useRef, useState } from "react";
import { TOWNS } from "@/lib/sample-data";
import type { Place, Seller } from "@/lib/types";

// Raritan Bay / Atlantic coastline around Monmouth County, NJ.
const COAST: [number, number][] = [[40.72,-74.45],[40.49,-74.45],[40.488,-74.29],[40.468,-74.262],[40.452,-74.226],[40.447,-74.2],[40.452,-74.17],[40.451,-74.14],[40.442,-74.11],[40.432,-74.08],[40.418,-74.045],[40.42,-74.0],[40.43,-73.995],[40.47,-74.005],[40.49,-74.0],[40.46,-73.985],[40.4,-73.978],[40.33,-73.975],[40.27,-73.985],[40.2,-74.005],[40.1,-74.03],[39.95,-74.05],[39.95,-73.5],[40.72,-73.5]];

export function MakerMap({
  center, radius, sellers, visible, selected, onSelect,
}: {
  center: Place;
  radius: number;
  sellers: Seller[];
  visible: Set<string>;
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  const ref = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState({ w: 600, h: 440 });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const { w: W, h: H } = size;
  const cos = Math.cos((center.lat * Math.PI) / 180);
  const s = (Math.min(W, H) / 2 - 22) / radius;
  const X = (g: number) => W / 2 + (g - center.lng) * cos * 69.17 * s;
  const Y = (a: number) => H / 2 - (a - center.lat) * 69 * s;
  const water = COAST.map(([a, g]) => `${X(g).toFixed(1)},${Y(a).toFixed(1)}`).join(" ");
  const sellerTowns = new Set(sellers.map((x) => x.town));

  // Town names, skipping any that would overlap "You", a maker pin, or a name already drawn.
  const taken: [number, number, number][] = [[W / 2, H / 2 + 8, 40]];
  sellers.forEach((sl) => taken.push([X(sl.lng), Y(sl.lat) - 8, 30]));
  const townLabels: [string, number, number][] = [];
  for (const [n, a, g] of TOWNS) {
    if (sellerTowns.has(n)) continue;
    const x = X(g), y = Y(a) + 4, half = n.length * 3.4;
    if (x < half || x > W - half || y < 14 || y > H - 6) continue;
    if (taken.some(([tx, ty, th]) => Math.abs(tx - x) < th + half && Math.abs(ty - y) < 16)) continue;
    taken.push([x, y, half]);
    townLabels.push([n, x, y]);
  }

  return (
    <svg id="map" ref={ref} role="img" aria-label={`Map of makers near ${center.label}`}>
      <rect width={W} height={H} fill="var(--land)" />
      <polygon points={water} fill="var(--water)" />
      <text x={X(-74.12)} y={Y(40.475)} fontSize="13" fontStyle="italic" fill="#3d7aa8" textAnchor="middle">Raritan Bay</text>
      <text x={X(-73.93)} y={Y(40.36)} fontSize="13" fontStyle="italic" fill="#3d7aa8" textAnchor="middle">Ocean</text>
      {[radius / 2, radius].map((r, i) => (
        <g key={i}>
          <circle cx={W / 2} cy={H / 2} r={r * s} fill={i ? "color-mix(in srgb,var(--hot) 6%,transparent)" : "none"} stroke="var(--ring)" strokeWidth={i ? 2 : 1.2} strokeDasharray={i ? "0" : "4 5"} />
          <text x={W / 2 + 4} y={H / 2 - r * s + 14} fontSize="12" fill="var(--mute)">{+r.toFixed(1)} mi</text>
        </g>
      ))}
      {townLabels.map(([n, x, y]) => (
        <text key={n} x={x} y={y} textAnchor="middle" fontSize="12" fill="var(--mute)" opacity=".8">{n}</text>
      ))}
      {sellers.map((sl) => {
        const on = visible.has(sl.id), sel = selected === sl.id;
        return (
          <g key={sl.id} className="pin" opacity={on ? 1 : 0.28} transform={`translate(${X(sl.lng).toFixed(1)},${Y(sl.lat).toFixed(1)})`} onClick={() => onSelect(sl.id)}>
            <title>{sl.name}</title>
            {sel && <circle r="22" fill="none" stroke="var(--hot)" strokeWidth="3" />}
            <path d="M0 6c-9-10-14-15-14-21a14 14 0 0128 0c0 6-5 11-14 21z" fill={sl.color} stroke="#fff" strokeWidth="2" />
            <text y="-11" textAnchor="middle" fontSize="13" fontWeight="800" fill="#fff">{sl.name[0]}</text>
            {sel && <text y="22" textAnchor="middle" fontSize="12" fontWeight="800" fill="var(--ink)" stroke="var(--land)" strokeWidth="3" paintOrder="stroke">{sl.name}</text>}
          </g>
        );
      })}
      <g transform={`translate(${W / 2},${H / 2})`} pointerEvents="none">
        <circle r="8" fill="var(--sky)" stroke="#fff" strokeWidth="3" />
        <text y="24" textAnchor="middle" fontSize="12" fontWeight="800" fill="var(--ink)" stroke="var(--land)" strokeWidth="3" paintOrder="stroke">You</text>
      </g>
    </svg>
  );
}

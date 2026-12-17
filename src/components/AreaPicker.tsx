"use client";

import { PLACES } from "@/lib/sample-data";
import { useApp } from "@/lib/store-context";

const NEAR_ME = "__near_me__";

export function AreaPicker() {
  const { area, setArea, toast } = useApp();
  const known = PLACES.find((p) => p.label === area.label);

  return (
    <label>
      Your area
      <select
        value={known ? area.label : NEAR_ME}
        onChange={(e) => {
          const v = e.target.value;
          if (v !== NEAR_ME) {
            setArea(PLACES.find((p) => p.label === v)!);
            return;
          }
          if (!navigator.geolocation) {
            toast("This browser can't share your location. Pick a town instead.");
            return;
          }
          navigator.geolocation.getCurrentPosition(
            (pos) =>
              setArea({
                label: "Near me",
                // Rounded to about 100 m. Your exact location is never saved.
                lat: Math.round(pos.coords.latitude * 1000) / 1000,
                lng: Math.round(pos.coords.longitude * 1000) / 1000,
              }),
            () => toast("Couldn't get your location. Pick a town instead."),
            { maximumAge: 600000, timeout: 10000 },
          );
        }}
      >
        {PLACES.map((p) => (
          <option key={p.label} value={p.label}>
            {p.label}
          </option>
        ))}
        <option value={NEAR_ME}>{known ? "Use my location" : "Near me"}</option>
      </select>
    </label>
  );
}

"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createDemoStore } from "./demo-store";
import { createLiveStore, supabase } from "./live-store";
import { PLACES } from "./sample-data";
import type { DataStore, Place } from "./types";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const SUPABASE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

export const isLive = Boolean(SUPABASE_URL && SUPABASE_KEY);
export const STRIPE_PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? "";
export const paymentsOn = isLive && Boolean(STRIPE_PUBLISHABLE_KEY);
export const supabaseClient = () => (isLive ? supabase(SUPABASE_URL, SUPABASE_KEY) : null);

interface Ctx {
  store: DataStore;
  area: Place;
  setArea: (p: Place) => void;
  toast: (msg: ReactNode) => void;
}

const StoreCtx = createContext<Ctx | null>(null);
const AREA_KEY = "handedLocal.area";

export function StoreProvider({ children }: { children: ReactNode }) {
  const store = useMemo(() => (isLive ? createLiveStore(SUPABASE_URL, SUPABASE_KEY, paymentsOn) : createDemoStore()), []);
  const [area, setAreaState] = useState<Place>(PLACES[0]);
  const [msg, setMsg] = useState<ReactNode>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(AREA_KEY) || "null");
      if (saved && typeof saved.lat === "number") setAreaState(saved);
    } catch {}
  }, []);

  const setArea = useCallback((p: Place) => {
    setAreaState(p);
    try {
      localStorage.setItem(AREA_KEY, JSON.stringify(p));
    } catch {}
  }, []);

  const toast = useCallback((m: ReactNode) => {
    setMsg(m);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMsg(null), 5200);
  }, []);

  return (
    <StoreCtx.Provider value={{ store, area, setArea, toast }}>
      {children}
      <div id="toast" role="status" style={{ display: msg ? "block" : "none" }}>
        {msg}
      </div>
    </StoreCtx.Provider>
  );
}

export function useApp(): Ctx {
  const c = useContext(StoreCtx);
  if (!c) throw new Error("useApp outside StoreProvider");
  return c;
}

/** Load data from the store and reload it whenever anything changes. */
export function useLoad<T>(fn: (s: DataStore) => Promise<T>, deps: unknown[] = []) {
  const { store } = useApp();
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => store.subscribe(() => setTick((t) => t + 1)), [store]);
  useEffect(() => {
    let live = true;
    fn(store).then(
      (d) => live && (setData(d), setError(null)),
      (e) => live && setError(e?.message ?? "Couldn't load this. Check your connection and try again."),
    );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store, tick, ...deps]);
  return { data, error, loading: data === undefined && !error };
}

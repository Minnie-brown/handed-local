// Server-only helpers for the API routes. Never import this from a page or component:
// it reads secret keys that must stay off the browser.
import "server-only";

import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import Stripe from "stripe";

const env = (name: string) => process.env[name] ?? "";

export const SUPABASE_URL = env("NEXT_PUBLIC_SUPABASE_URL");
const SUPABASE_PUBLIC_KEY = env("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY") || env("NEXT_PUBLIC_SUPABASE_ANON_KEY");
const SUPABASE_SECRET_KEY = env("SUPABASE_SECRET_KEY") || env("SUPABASE_SERVICE_ROLE_KEY");
const STRIPE_SECRET_KEY = env("STRIPE_SECRET_KEY");
export const STRIPE_WEBHOOK_SECRET = env("STRIPE_WEBHOOK_SECRET");

/**
 * Optional platform cut of each card sale, in percent. Off by default: makers pay the
 * monthly plan instead, and Handed Local covers Stripe's processing fee.
 */
export const PLATFORM_FEE_PERCENT = Math.min(50, Math.max(0, Number(env("PLATFORM_FEE_PERCENT") || 0)));

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** Names (never values) of the server settings card payments still need. */
export function missingPaymentSettings(): string[] {
  const m: string[] = [];
  if (!SUPABASE_URL) m.push("NEXT_PUBLIC_SUPABASE_URL");
  if (!SUPABASE_PUBLIC_KEY) m.push("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  if (!SUPABASE_SECRET_KEY) m.push("SUPABASE_SECRET_KEY");
  if (!STRIPE_SECRET_KEY) m.push("STRIPE_SECRET_KEY");
  if (!STRIPE_WEBHOOK_SECRET) m.push("STRIPE_WEBHOOK_SECRET");
  return m;
}

export function paymentsConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_PUBLIC_KEY && SUPABASE_SECRET_KEY && STRIPE_SECRET_KEY);
}

let stripeClient: Stripe | null = null;
export function stripe(): Stripe {
  if (!STRIPE_SECRET_KEY) throw new HttpError(503, "Card payments aren't set up on this site yet.");
  if (!stripeClient) stripeClient = new Stripe(STRIPE_SECRET_KEY, { appInfo: { name: "Handed Local" } });
  return stripeClient;
}

let adminClient: SupabaseClient | null = null;
/** Full-access database client. Use only after checking who the caller is. */
export function admin(): SupabaseClient {
  if (!SUPABASE_URL || !SUPABASE_SECRET_KEY) throw new HttpError(503, "The server isn't connected to the database yet.");
  if (!adminClient) adminClient = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  return adminClient;
}

/** The signed-in caller, plus a database client that acts as them (so all security rules apply). */
export async function caller(req: Request): Promise<{ user: User; db: SupabaseClient }> {
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token || !SUPABASE_URL || !SUPABASE_PUBLIC_KEY) throw new HttpError(401, "Please sign in first.");
  const db = createClient(SUPABASE_URL, SUPABASE_PUBLIC_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) throw new HttpError(401, "Your sign-in has expired. Please sign in again.");
  return { user: data.user, db };
}

const LIVE_SITE = "https://www.handedlocal.com";

/**
 * The address Stripe sends people back to. Never taken from what the visitor's browser
 * claims the site is called, so a trick request can't send someone to a look-alike site.
 */
export function siteOrigin(req: Request): string {
  const configured = env("NEXT_PUBLIC_SITE_URL").replace(/\/$/, "");
  if (configured) return configured;
  if (env("VERCEL_ENV") === "production") return LIVE_SITE;
  const vercelHost = env("VERCEL_BRANCH_URL") || env("VERCEL_URL");
  if (vercelHost) return `https://${vercelHost}`;
  return new URL(req.url).origin; // running on your own computer
}

/**
 * Rate limit: at most `max` tries per `windowSeconds` for this person and action.
 * Counted in the database, so it holds across all of Vercel's servers.
 */
export async function limit(userId: string, action: string, max: number, windowSeconds: number) {
  const { data, error } = await admin().rpc("take_rate_limit", {
    p_bucket: action, p_key: userId, p_max: max, p_window_seconds: windowSeconds,
  });
  if (error) {
    if (/take_rate_limit/.test(error.message) || error.code === "PGRST202" || error.code === "42883")
      throw new HttpError(503, "The database is missing the security update. In Supabase SQL Editor, run supabase/migrations/0008_security.sql.");
    throw Object.assign(new Error(error.message), { code: error.code });
  }
  if (data !== true) throw new HttpError(429, "Too many tries in a short time. Please wait a few minutes and try again.");
}

/** Read a JSON body, refusing anything huge or not JSON. */
export async function body<T>(req: Request, maxBytes = 8_000): Promise<Partial<T>> {
  const text = await req.text();
  if (text.length > maxBytes) throw new HttpError(413, "That request is too large.");
  try {
    const v = JSON.parse(text || "{}");
    if (!v || typeof v !== "object" || Array.isArray(v)) throw new Error();
    return v as Partial<T>;
  } catch {
    throw new HttpError(400, "That request couldn't be read.");
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function uuid(v: unknown, what = "item"): string {
  if (typeof v !== "string" || !UUID.test(v)) throw new HttpError(400, `That ${what} wasn't found.`);
  return v;
}

export function json(data: unknown, status = 200) {
  return Response.json(data, { status });
}

/** Wrap a route handler so thrown errors become a friendly JSON message. */
export function handle<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (e) {
      if (e instanceof HttpError) return json({ error: e.message }, e.status);
      console.error("API error:", e);
      return json({ error: explain(e) }, 500);
    }
  };
}

/**
 * Turn a setup or service failure into a plain sentence that says what to fix.
 * Never includes key values: only which setting or step is the problem.
 */
function explain(e: unknown): string {
  const o = (e && typeof e === "object" ? e : {}) as { message?: unknown; code?: unknown; type?: unknown; rawType?: unknown };
  const msg = String(o.message ?? "");
  const type = String(o.type ?? o.rawType ?? "");
  // Database
  if (/handoff_photo_path|handoff_at|bucket not found/i.test(msg))
    return "The database is missing the hand-off photo update. In Supabase SQL Editor, run supabase/migrations/0007_handoff_photos.sql.";
  if (/seller_billing|review_status|plan_status|trial_ends_at|seller_applications/i.test(msg) && (o.code === "42P01" || o.code === "42703" || /does not exist/i.test(msg)))
    return "The database is missing the juried shops update. In Supabase SQL Editor, run supabase/migrations/0005_jury_and_plan.sql.";
  if (/relation .*seller_stripe.* does not exist|column .*accepts_cards.* does not exist|column .*payment_status.* does not exist/i.test(msg) || o.code === "42P01" || o.code === "42703")
    return "The database is missing the payments update. In Supabase SQL Editor, run supabase/migrations/0002_payments.sql.";
  if (/invalid api key|jwt|unregistered api key|invalid jws/i.test(msg) && !type)
    return "The server couldn't sign in to Supabase. Check SUPABASE_SECRET_KEY in Vercel (it starts with sb_secret_ and comes from the same Supabase project), then redeploy.";
  // Stripe
  if (type === "StripeAuthenticationError" || /invalid api key provided/i.test(msg))
    return "Stripe didn't accept the secret key. Check STRIPE_SECRET_KEY in Vercel (sk_test_ in test mode), then redeploy.";
  if (type.startsWith("Stripe") || /^Stripe/.test(String((e as { constructor?: { name?: string } })?.constructor?.name ?? ""))) {
    // Stripe's own messages are written for people (e.g. Connect not finished) and contain no secrets.
    return `Stripe said: ${msg || "an unknown error"}`;
  }
  // Anything else: don't show internal details to visitors. The full error is in Vercel's logs.
  return "Something went wrong on our side. Please try again in a minute.";
}

/** Run a database function as the caller; database rule errors pass through as readable messages. */
export async function rpc<T>(db: SupabaseClient, fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await db.rpc(fn, args);
  if (error) {
    // Rules written in our database functions are plain sentences meant for people (code P0001).
    if (error.code === "P0001") throw new HttpError(400, error.message);
    if (error.code === "23514" || error.code === "22001") throw new HttpError(400, "Some details are too long or not allowed. Please shorten them and try again.");
    if (error.code === "42501") throw new HttpError(403, "You don't have permission to do that.");
    throw Object.assign(new Error(error.message), { code: error.code });
  }
  return data as T;
}

export async function must<T>(p: PromiseLike<{ data: T; error: { message: string; code?: string } | null }>): Promise<T> {
  const { data, error } = await p;
  if (error) throw Object.assign(new Error(error.message), { code: error.code });
  return data;
}

/** Check Stripe for whether the shop's account can receive money, and record it. */
export async function refreshShopStripe(sellerId: string): Promise<{ connected: boolean; active: boolean; accountId?: string }> {
  const row = await must(admin().from("seller_stripe").select("stripe_account_id").eq("seller_id", sellerId).maybeSingle());
  if (!row) return { connected: false, active: false };
  const acct = await stripe().v2.core.accounts.retrieve(row.stripe_account_id, { include: ["configuration.recipient"] });
  const active = acct.configuration?.recipient?.capabilities?.stripe_balance?.stripe_transfers?.status === "active";
  await must(admin().from("seller_stripe").update({ transfers_active: active, updated_at: new Date().toISOString() }).eq("seller_id", sellerId));
  await must(admin().from("sellers").update({ accepts_cards: active }).eq("id", sellerId));
  return { connected: true, active, accountId: row.stripe_account_id };
}

export async function ownShop(userId: string) {
  const shop = await must(admin().from("sellers").select("id, name").eq("owner_id", userId).maybeSingle());
  if (!shop) throw new HttpError(404, "You don't have a shop yet.");
  return shop as { id: string; name: string };
}

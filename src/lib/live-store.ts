// Live mode: shared data in Supabase. Security is enforced by the database
// rules in supabase/migrations, not by this file.

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type {
  AdminShop, DataStore, HandoffSettings, NewProduct, NewRequest, NewShop, Product,
  RequestView, Seller, StatusAction, Viewer,
} from "./types";
import { ART_FOR_CATEGORY, SHOP_COLORS, slugify } from "./util";
import { shopIsOpen } from "./plan";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

let client: SupabaseClient | null = null;
export function supabase(url: string, key: string): SupabaseClient {
  if (!client) client = createClient(url, key, { auth: { persistSession: true, detectSessionInUrl: true, flowType: "pkce" } });
  return client;
}

const toProduct = (p: Row): Product => ({
  id: p.id,
  sellerId: p.seller_id,
  name: p.name,
  priceCents: p.price_cents,
  category: p.category,
  artKind: p.art_kind,
  artColor: p.art_color,
  artBg: p.art_bg,
  imageUrl: p.image_url,
  shipCents: p.ship_estimate_cents,
  isActive: p.is_active,
});

const toSeller = (s: Row): Seller => ({
  id: s.id,
  slug: s.slug,
  ownerId: s.owner_id,
  name: s.name,
  town: s.town,
  lat: s.lat,
  lng: s.lng,
  color: s.color,
  categories: s.categories ?? [],
  bio: s.bio,
  offersPickup: s.offers_pickup,
  pickupArea: s.pickup_area,
  pickupDays: s.pickup_days ?? [],
  pickupHours: s.pickup_hours,
  offersDropoff: s.offers_dropoff,
  dropoffMiles: Number(s.dropoff_miles),
  dropoffBaseCents: s.dropoff_base_cents,
  dropoffPerMileCents: s.dropoff_per_mile_cents,
  views: s.views,
  isSample: s.is_sample,
  acceptsCards: Boolean(s.accepts_cards),
  photoUrl: s.photo_url ?? null,
  reviewStatus: s.review_status ?? "approved",
  reviewNote: s.review_note ?? "",
  planStatus: s.plan_status ?? "exempt",
  trialEndsAt: s.trial_ends_at ?? null,
  isOpen: shopIsOpen(s.review_status ?? "approved", s.plan_status ?? "exempt", s.trial_ends_at ?? null, Boolean(s.accepts_cards)),
  products: ((s.products ?? []) as Row[]).map(toProduct),
});

const placeholderProduct = (r: Row): Product => ({
  id: r.product_id, sellerId: r.seller_id, name: "Item no longer listed", priceCents: r.item_price_cents,
  category: "", artKind: "gift", artColor: "#6d5876", artBg: "#efdbe6", shipCents: 0, isActive: false,
});

const toRequest = (r: Row): RequestView => ({
  id: r.id,
  sellerId: r.seller_id,
  sellerSlug: r.seller?.slug ?? "",
  sellerName: r.seller?.name ?? "Shop",
  product: r.product ? toProduct(r.product) : placeholderProduct(r),
  buyerName: r.buyer_name,
  buyerTown: r.buyer_town,
  qty: r.qty,
  method: r.method,
  date: r.handoff_date,
  slot: r.slot,
  note: r.note,
  dropoffAddress: r.dropoff_address,
  itemPriceCents: r.item_price_cents,
  feeCents: r.fee_cents,
  platformFeeCents: r.platform_fee_cents ?? 0,
  status: r.status,
  paymentStatus: r.payment_status ?? "none",
  sellerReply: r.seller_reply,
  buyerSeen: r.buyer_seen,
  createdAt: new Date(r.created_at).getTime(),
  pickupAddress: null,
  handoffPhotoPath: r.handoff_photo_path ?? null,
  handoffAt: r.handoff_at ? new Date(r.handoff_at).getTime() : null,
});

const SELLER_COLS = "*, products(*)";
const REQUEST_COLS = "*, product:products(*), seller:sellers(id, slug, name)";

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

export function createLiveStore(url: string, key: string, payments = false): DataStore {
  const sb = supabase(url, key);
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((l) => l());
  sb.auth.onAuthStateChange(() => notify());

  /** Call one of our own server routes as the signed-in user. */
  const api = async <T,>(path: string, body: unknown = {}): Promise<T> => {
    const token = (await sb.auth.getSession()).data.session?.access_token;
    if (!token) throw new Error("Please sign in first.");
    const res = await fetch(path, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Something went wrong. Please try again.");
    return data as T;
  };

  const uid = async () => (await sb.auth.getSession()).data.session?.user.id ?? null;
  const requireUid = async () => {
    const id = await uid();
    if (!id) throw new Error("Please sign in first.");
    return id;
  };

  return {
    mode: "live",
    async getViewer(): Promise<Viewer> {
      const user = (await sb.auth.getSession()).data.session?.user;
      if (!user) return { signedIn: false, userId: null, email: null, displayName: "", isAdmin: false };
      const [prof, status] = await Promise.all([
        sb.from("profiles").select("display_name").eq("id", user.id).maybeSingle(),
        sb.rpc("admin_status"),
      ]);
      // Before the security update (0008) is run, fall back to the older check.
      const adminState = status.error ? ((await sb.rpc("is_admin")).data === true ? "yes" : "no") : String(status.data);
      return {
        signedIn: true,
        userId: user.id,
        email: user.email ?? null,
        displayName: prof.data?.display_name || (user.email ?? "").split("@")[0],
        isAdmin: adminState === "yes",
        adminNeedsCode: adminState === "needs_code",
      };
    },
    async listSellers() {
      const rows = check(await sb.from("sellers").select(SELLER_COLS).eq("is_listed", true).order("position", { referencedTable: "products" }));
      // Owners and admins can also read pending shops; the map shows only open ones.
      return (rows as Row[]).map(toSeller).filter((s) => s.isOpen);
    },
    async getSeller(slug) {
      const row = check(await sb.from("sellers").select(SELLER_COLS).eq("slug", slug).order("position", { referencedTable: "products" }).maybeSingle());
      return row ? toSeller(row as Row) : null;
    },
    async recordView(sellerId) {
      await sb.rpc("record_shop_view", { p_seller_id: sellerId });
    },
    async createRequest(i: NewRequest) {
      const res = await api<{ requestId: string; clientSecret?: string | null }>("/api/requests", i);
      notify();
      return res;
    },
    async myRequests() {
      const id = await uid();
      if (!id) return [];
      const rows = check(await sb.from("requests").select(REQUEST_COLS).eq("buyer_id", id).order("created_at", { ascending: false }));
      const list = (rows as Row[]).map(toRequest);
      const needAddr = [...new Set(list.filter((r) => r.method === "pickup" && (r.status === "accepted" || r.status === "ready")).map((r) => r.sellerId))];
      if (needAddr.length) {
        const addrs = check(await sb.from("seller_private").select("seller_id, pickup_address").in("seller_id", needAddr)) as Row[];
        for (const r of list) {
          if (r.method === "pickup" && (r.status === "accepted" || r.status === "ready")) {
            r.pickupAddress = addrs.find((a) => a.seller_id === r.sellerId)?.pickup_address || null;
          }
        }
      }
      return list;
    },
    async markMyRequestsSeen() {
      if (!(await uid())) return;
      await sb.rpc("mark_my_requests_seen");
    },
    async myShops() {
      const id = await uid();
      if (!id) return [];
      const rows = check(await sb.from("sellers").select(SELLER_COLS).eq("owner_id", id).order("position", { referencedTable: "products" }));
      return (rows as Row[]).map(toSeller);
    },
    async shopRequests(sellerId) {
      const rows = check(await sb.from("requests").select(REQUEST_COLS).eq("seller_id", sellerId).order("created_at", { ascending: false }));
      return (rows as Row[]).map(toRequest);
    },
    async privatePickupAddress(sellerId) {
      const row = check(await sb.from("seller_private").select("pickup_address").eq("seller_id", sellerId).maybeSingle()) as Row | null;
      return row?.pickup_address ?? "";
    },
    async setStatus(requestId: string, action: StatusAction, reply = "", handoffPhoto?: Blob) {
      let photoPath: string | undefined;
      if (action === "complete") {
        if (!handoffPhoto) throw new Error("Take a hand-off photo to finish this order.");
        photoPath = `${requestId}/${crypto.randomUUID()}.jpg`;
        const up = await sb.storage.from("handoffs").upload(photoPath, handoffPhoto, { contentType: "image/jpeg", upsert: false });
        if (up.error) {
          throw new Error(up.error.message.includes("row-level security")
            ? "Only the maker can add a hand-off photo, while the order is open."
            : up.error.message.includes("not found") ? "The database is missing the hand-off photo update (0007_handoff_photos.sql)." : up.error.message);
        }
      }
      await api(`/api/requests/${requestId}/status`, { action, reply, photoPath });
      notify();
    },
    async handoffPhotoUrl(path) {
      const res = await sb.storage.from("handoffs").createSignedUrl(path, 3600);
      return res.data?.signedUrl ?? null;
    },
    async updateSettings(sellerId, s: HandoffSettings) {
      check(await sb.from("sellers").update({
        offers_pickup: s.offersPickup, pickup_area: s.pickupArea, pickup_days: s.pickupDays,
        pickup_hours: s.pickupHours, offers_dropoff: s.offersDropoff, dropoff_miles: s.dropoffMiles,
        dropoff_base_cents: s.dropoffBaseCents, dropoff_per_mile_cents: s.dropoffPerMileCents,
      }).eq("id", sellerId));
      check(await sb.from("seller_private").upsert({ seller_id: sellerId, pickup_address: s.pickupAddress, updated_at: new Date().toISOString() }));
      notify();
    },
    async createShop(i: NewShop) {
      const owner = await requireUid();
      const color = SHOP_COLORS[Math.floor(Math.random() * SHOP_COLORS.length)];
      const base = slugify(i.name);
      let row: Row | null = null;
      for (let attempt = 0; attempt < 5 && !row; attempt++) {
        const slug = attempt === 0 ? base : `${base}-${Math.floor(Math.random() * 900 + 100)}`;
        const res = await sb.from("sellers").insert({
          owner_id: owner, slug, name: i.name, town: i.town, lat: i.lat, lng: i.lng, color,
          categories: [i.category], bio: i.bio, offers_pickup: i.offersPickup,
          pickup_days: ["Sat"], pickup_hours: i.offersPickup ? "Sat 10am–1pm" : "",
          offers_dropoff: i.offersDropoff, dropoff_miles: 5,
        }).select("*").single();
        if (res.error) {
          if (res.error.code === "23505" && res.error.message.includes("owner_id")) throw new Error("You already have a shop. Open the Seller hub to manage it.");
          if (res.error.code !== "23505") throw new Error(res.error.message);
        } else row = res.data as Row;
      }
      if (!row) throw new Error("Couldn't pick a web address for that shop name. Try a slightly different name.");
      check(await sb.from("products").insert({
        seller_id: row.id, name: i.firstItemName, price_cents: i.firstItemPriceCents, category: i.category,
        art_kind: ART_FOR_CATEGORY[i.category] ?? "gift", art_color: color, art_bg: "#f4ecf7",
      }));
      check(await sb.from("seller_private").insert({ seller_id: row.id, pickup_address: "" }));
      check(await sb.from("seller_applications").insert({ seller_id: row.id, links: i.links, process: i.process }));
      notify();
      return toSeller({ ...row, products: [] });
    },
    async addProduct(sellerId, i: NewProduct) {
      const s = check(await sb.from("sellers").select("color, products(count)").eq("id", sellerId).single()) as Row;
      check(await sb.from("products").insert({
        seller_id: sellerId, name: i.name, price_cents: i.priceCents, category: i.category,
        art_kind: ART_FOR_CATEGORY[i.category] ?? "gift", art_color: s.color, art_bg: "#f4ecf7",
        image_url: i.imageUrl ?? null,
        position: s.products?.[0]?.count ?? 0,
      }));
      notify();
    },
    async setProductActive(productId, active) {
      check(await sb.from("products").update({ is_active: active }).eq("id", productId));
      notify();
    },
    async uploadPhoto(sellerId, photo) {
      const path = `${sellerId}/${crypto.randomUUID()}.jpg`;
      const up = await sb.storage.from("photos").upload(path, photo, { contentType: "image/jpeg", cacheControl: "31536000", upsert: false });
      if (up.error) throw new Error(up.error.message.includes("row-level security") ? "You can only add photos to your own shop." : up.error.message);
      return sb.storage.from("photos").getPublicUrl(path).data.publicUrl;
    },
    async setProductPhoto(productId, url) {
      check(await sb.from("products").update({ image_url: url }).eq("id", productId));
      notify();
    },
    async setShopPhoto(sellerId, url) {
      check(await sb.from("sellers").update({ photo_url: url }).eq("id", sellerId));
      notify();
    },
    async listAllShops() {
      const rows = check(await sb.rpc("admin_shops")) as Row[];
      return rows.map((r): AdminShop => ({
        id: r.id, slug: r.slug, name: r.name, town: r.town, bio: r.bio, categories: r.categories ?? [],
        photoUrl: r.photo_url, reviewStatus: r.review_status, reviewNote: r.review_note,
        planStatus: r.plan_status, trialEndsAt: r.trial_ends_at, createdAt: r.created_at,
        ownerEmail: r.owner_email, links: r.links, process: r.process, productCount: Number(r.product_count),
        acceptsCards: Boolean(r.accepts_cards),
      }));
    },
    async reviewShop(sellerId, decision, note) {
      check(await sb.rpc("review_shop", { p_seller_id: sellerId, p_decision: decision, p_note: note }));
      notify();
    },
    async removeShop(sellerId) {
      const res = await api<{ problems?: string[] }>(`/api/admin/shops/${encodeURIComponent(sellerId)}/remove`);
      notify();
      return res.problems ?? [];
    },
    async signOut() {
      await sb.auth.signOut();
      notify();
    },
    payments: payments
      ? {
          async sync(requestId) {
            await api(`/api/requests/${requestId}/sync`);
            notify();
          },
          status: () => api("/api/stripe/status"),
          onboardingUrl: async () => (await api<{ url: string }>("/api/stripe/connect")).url,
          dashboardUrl: async () => (await api<{ url: string }>("/api/stripe/dashboard")).url,
        }
      : undefined,
    billing: payments
      ? {
          checkoutUrl: async () => (await api<{ url: string }>("/api/billing/checkout")).url,
          portalUrl: async () => (await api<{ url: string }>("/api/billing/portal")).url,
          async sync() {
            await api("/api/billing/sync");
            notify();
          },
        }
      : undefined,
    subscribe(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
  };
}

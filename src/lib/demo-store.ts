// Demo mode: everything lives in this browser's localStorage, like the prototype.
// Used automatically when Supabase keys are not set.

import { SAMPLE_SELLERS } from "./sample-data";
import { FREE_DAYS } from "./pricing";
import { shopIsOpen } from "./plan";
import type {
  AdminShop, DataStore, HandoffSettings, NewProduct, NewRequest, NewShop, RequestView,
  Seller, Status, StatusAction, Viewer,
} from "./types";
import { blobToDataUrl, shrinkPhoto } from "./image";
import { ART_FOR_CATEGORY, SHOP_COLORS, dropFeeCents, miles, nextDay, slugify, today } from "./util";

interface DemoRequest {
  id: string;
  sellerId: string;
  productId: string;
  buyerName: string;
  buyerTown: string;
  mine: boolean;
  qty: number;
  method: "pickup" | "dropoff";
  date: string;
  slot: string;
  note: string;
  dropoffAddress: string;
  itemPriceCents: number;
  feeCents: number;
  status: Status;
  sellerReply: string;
  buyerSeen: boolean;
  createdAt: number;
  handoffPhotoPath?: string | null;
  handoffAt?: number | null;
}

interface DemoState {
  version: 2;
  sellers: Seller[];
  addresses: Record<string, string>;
  requests: DemoRequest[];
  applications?: Record<string, { links: string; process: string; createdAt: string; email: string }>;
}

const KEY = "handedLocal.demo.v2";

function freshState(): DemoState {
  const sellers: Seller[] = SAMPLE_SELLERS.map((s) => ({
    ...s,
    id: s.slug,
    ownerId: null,
    isSample: false,
    acceptsCards: false,
    reviewStatus: "approved" as const,
    reviewNote: "",
    planStatus: "exempt" as const,
    trialEndsAt: null,
    isOpen: true,
    products: s.products.map((p, i) => ({ ...p, id: `${s.slug}-${i}`, sellerId: s.slug, isActive: true })),
  }));
  const addresses: Record<string, string> = {};
  sellers.forEach((s, i) => (addresses[s.id] = s.offersPickup ? `${10 + i * 7} Sample St, ${s.town} (sample address)` : ""));
  const price = (sid: string, i: number) => sellers.find((s) => s.id === sid)!.products[i].priceCents;
  const req = (r: Omit<DemoRequest, "itemPriceCents" | "buyerSeen" | "dropoffAddress"> & { dropoffAddress?: string }): DemoRequest => ({
    dropoffAddress: "",
    ...r,
    itemPriceCents: price(r.sellerId, Number(r.productId.split("-").pop())),
    buyerSeen: true,
  });
  const now = Date.now();
  return {
    version: 2,
    sellers,
    addresses,
    requests: [
      req({ id: "r1", sellerId: "lulily-designs", productId: "lulily-designs-0", qty: 1, method: "pickup", date: nextDay(["Wed"]), slot: "Wed 4–7pm", buyerName: "Dana R.", mine: false, buyerTown: "Holmdel", note: "Gift for my niece, can you add a bow?", status: "pending", feeCents: 0, sellerReply: "", createdAt: now - 36e5 }),
      req({ id: "r2", sellerId: "lulily-designs", productId: "lulily-designs-2", qty: 2, method: "dropoff", date: today(2), slot: "Evening", buyerName: "Marcus T.", mine: false, buyerTown: "Keyport", note: "", dropoffAddress: "8 Front St, Keyport", status: "pending", feeCents: 400, sellerReply: "", createdAt: now - 72e5 }),
      req({ id: "r3", sellerId: "lulily-designs", productId: "lulily-designs-1", qty: 1, method: "pickup", date: nextDay(["Sat"]), slot: "Sat 10am–2pm", buyerName: "Priya S.", mine: false, buyerTown: "Aberdeen", note: "Size M please", status: "accepted", feeCents: 0, sellerReply: "See you Saturday! Look for the pink bin by the door.", createdAt: now - 864e5 }),
    ],
  };
}

export function createDemoStore(): DataStore {
  let state: DemoState | null = null;
  const listeners = new Set<() => void>();
  const viewed = new Set<string>();

  const load = (): DemoState => {
    if (state) return state;
    try {
      const v = JSON.parse(localStorage.getItem(KEY) || "null");
      if (v && v.version === 2) state = v;
    } catch {}
    if (!state) state = freshState();
    // Older demo data from before juried shops: treat those shops as approved.
    for (const s of state.sellers) {
      if (!s.reviewStatus) Object.assign(s, { reviewStatus: "approved", reviewNote: "", planStatus: "exempt", trialEndsAt: null });
    }
    state.applications ??= {};
    return state;
  };
  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {}
    listeners.forEach((l) => l());
  };
  const seller = (id: string) => {
    const s = load().sellers.find((x) => x.id === id);
    if (!s) throw new Error("Shop not found.");
    return s;
  };
  const view = (r: DemoRequest): RequestView => {
    const s = seller(r.sellerId);
    const product = s.products.find((p) => p.id === r.productId) ?? s.products[0];
    const showAddress = r.mine && r.method === "pickup" && (r.status === "accepted" || r.status === "ready");
    return {
      ...r,
      paymentStatus: "none",
      sellerSlug: s.slug,
      sellerName: s.name,
      product,
      pickupAddress: showAddress ? load().addresses[s.id] || s.pickupArea : null,
    };
  };
  const byNewest = (a: { createdAt: number }, b: { createdAt: number }) => b.createdAt - a.createdAt;
  const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));
  const withOpen = (s: Seller): Seller => ({ ...clone(s), isOpen: shopIsOpen(s.reviewStatus, s.planStatus, s.trialEndsAt) });

  const viewer: Viewer = { signedIn: true, userId: "demo-user", email: null, displayName: "You", isAdmin: true };

  return {
    mode: "demo",
    async getViewer() {
      return viewer;
    },
    async listSellers() {
      return load().sellers.map(withOpen).filter((s) => s.isOpen);
    },
    async getSeller(slug) {
      const s = load().sellers.find((x) => x.slug === slug);
      return s ? withOpen(s) : null;
    },
    async recordView(sellerId) {
      if (viewed.has(sellerId)) return;
      viewed.add(sellerId);
      seller(sellerId).views++;
      save();
    },
    async createRequest(input: NewRequest) {
      const st = load();
      const s = st.sellers.find((x) => x.products.some((p) => p.id === input.productId));
      if (!s) throw new Error("That item is no longer available.");
      if (!shopIsOpen(s.reviewStatus, s.planStatus, s.trialEndsAt)) throw new Error("That shop is not taking requests right now.");
      const p = s.products.find((x) => x.id === input.productId)!;
      const fee = input.method === "dropoff" ? dropFeeCents(s, miles({ lat: input.buyerLat, lng: input.buyerLng }, s)) : 0;
      st.requests.push({
        id: `r${Date.now()}`,
        sellerId: s.id,
        productId: p.id,
        buyerName: input.buyerName || "Guest buyer",
        buyerTown: input.buyerTown,
        mine: true,
        qty: input.qty,
        method: input.method,
        date: input.date,
        slot: input.slot,
        note: input.note,
        dropoffAddress: input.method === "dropoff" ? input.dropoffAddress : "",
        itemPriceCents: p.priceCents,
        feeCents: fee,
        status: "pending",
        sellerReply: "",
        buyerSeen: true,
        createdAt: Date.now(),
      });
      save();
      return { requestId: st.requests[st.requests.length - 1].id };
    },
    async myRequests() {
      return load().requests.filter((r) => r.mine).sort(byNewest).map(view);
    },
    async markMyRequestsSeen() {
      let changed = false;
      for (const r of load().requests) if (r.mine && !r.buyerSeen) { r.buyerSeen = true; changed = true; }
      if (changed) save();
    },
    async myShops() {
      return load().sellers.map(withOpen);
    },
    async shopRequests(sellerId) {
      return load().requests.filter((r) => r.sellerId === sellerId).sort(byNewest).map(view);
    },
    async privatePickupAddress(sellerId) {
      return load().addresses[sellerId] ?? "";
    },
    async setStatus(requestId: string, action: StatusAction, reply = "", handoffPhoto?: Blob) {
      const r = load().requests.find((x) => x.id === requestId);
      if (!r) throw new Error("Request not found.");
      const msg = reply.trim();
      if (action === "accept" && r.status === "pending") {
        Object.assign(r, { status: "accepted", sellerReply: msg || "Accepted! See you then.", buyerSeen: false });
      } else if (action === "decline" && r.status === "pending") {
        Object.assign(r, { status: "declined", sellerReply: msg || "Sorry, I can't make this one work.", buyerSeen: false });
      } else if (action === "ready" && r.status === "accepted") {
        Object.assign(r, { status: "ready", buyerSeen: false });
      } else if (action === "complete" && (r.status === "accepted" || r.status === "ready")) {
        if (!handoffPhoto) throw new Error("Take a hand-off photo to finish this order.");
        // Demo keeps a small copy of the photo in this browser.
        const small = await shrinkPhoto(new File([handoffPhoto], "h.jpg", { type: "image/jpeg" }), 600, 0.75);
        Object.assign(r, { status: "completed", handoffPhotoPath: await blobToDataUrl(small), handoffAt: Date.now(), buyerSeen: false });
      } else if (action === "cancel" && r.status === "pending" && r.mine) {
        r.status = "cancelled";
      } else {
        throw new Error(`Can't ${action} a request that is ${r.status}.`);
      }
      save();
    },
    async handoffPhotoUrl(path) {
      return path; // demo stores the photo itself
    },
    async updateSettings(sellerId, s: HandoffSettings) {
      const { pickupAddress, ...pub } = s;
      Object.assign(seller(sellerId), pub);
      load().addresses[sellerId] = pickupAddress;
      save();
    },
    async createShop(input: NewShop) {
      const st = load();
      let slug = slugify(input.name);
      while (st.sellers.some((x) => x.slug === slug)) slug += "-" + Math.floor(Math.random() * 90 + 10);
      const color = SHOP_COLORS[st.sellers.length % SHOP_COLORS.length];
      const s: Seller = {
        id: slug, slug, ownerId: "demo-user", name: input.name, town: input.town,
        lat: input.lat, lng: input.lng, color, categories: [input.category],
        bio: input.bio || "New maker on Handed Local.",
        offersPickup: input.offersPickup, pickupArea: "", pickupDays: ["Sat"],
        pickupHours: input.offersPickup ? "Sat 10am–1pm" : "",
        offersDropoff: input.offersDropoff, dropoffMiles: 5, dropoffBaseCents: 200, dropoffPerMileCents: 50,
        views: 0, isSample: false, acceptsCards: false,
        reviewStatus: "pending", reviewNote: "", planStatus: "none", trialEndsAt: null, isOpen: false,
        products: [{
          id: `${slug}-0`, sellerId: slug, name: input.firstItemName, priceCents: input.firstItemPriceCents,
          category: input.category, artKind: ART_FOR_CATEGORY[input.category] ?? "gift",
          artColor: color, artBg: "#f4ecf7", shipCents: 800, isActive: true,
        }],
      };
      st.sellers.push(s);
      st.addresses[s.id] = "";
      st.applications![s.id] = { links: input.links, process: input.process, createdAt: new Date().toISOString(), email: "you@example.com" };
      save();
      return clone(s);
    },
    async addProduct(sellerId, input: NewProduct) {
      const s = seller(sellerId);
      s.products.push({
        id: `${s.id}-${Date.now()}`, sellerId, name: input.name, priceCents: input.priceCents,
        category: input.category, artKind: ART_FOR_CATEGORY[input.category] ?? "gift",
        artColor: s.color, artBg: "#f4ecf7", shipCents: 800, isActive: true, imageUrl: input.imageUrl ?? null,
      });
      save();
    },
    async setProductActive(productId, active) {
      for (const s of load().sellers) {
        const p = s.products.find((x) => x.id === productId);
        if (p) { p.isActive = active; save(); return; }
      }
    },
    async uploadPhoto(_sellerId, photo) {
      // Demo mode keeps photos in this browser, so store a small copy.
      const small = await shrinkPhoto(new File([photo], "p.jpg", { type: "image/jpeg" }), 700, 0.8);
      return blobToDataUrl(small);
    },
    async setProductPhoto(productId, url) {
      for (const s of load().sellers) {
        const p = s.products.find((x) => x.id === productId);
        if (p) {
          p.imageUrl = url;
          try { save(); } catch { throw new Error("This browser is out of space for demo photos. Reset demo data to clear them."); }
          return;
        }
      }
    },
    async setShopPhoto(sellerId, url) {
      seller(sellerId).photoUrl = url;
      save();
    },
    async listAllShops() {
      const st = load();
      return st.sellers
        .map((s): AdminShop => ({
          id: s.id, slug: s.slug, name: s.name, town: s.town, bio: s.bio, categories: s.categories,
          photoUrl: s.photoUrl ?? null, reviewStatus: s.reviewStatus, reviewNote: s.reviewNote,
          planStatus: s.planStatus, trialEndsAt: s.trialEndsAt,
          createdAt: st.applications![s.id]?.createdAt ?? new Date(0).toISOString(),
          ownerEmail: st.applications![s.id]?.email ?? null,
          links: st.applications![s.id]?.links ?? "", process: st.applications![s.id]?.process ?? "",
          productCount: s.products.length,
          acceptsCards: true,
        }))
        .sort((a, b) => Number(b.reviewStatus === "pending") - Number(a.reviewStatus === "pending") || b.createdAt.localeCompare(a.createdAt));
    },
    async reviewShop(sellerId, decision, note) {
      const s = seller(sellerId);
      s.reviewStatus = decision;
      s.reviewNote = note;
      if (decision === "approved" && !s.trialEndsAt && s.planStatus !== "exempt") {
        s.trialEndsAt = new Date(Date.now() + FREE_DAYS * 864e5).toISOString();
      }
      save();
    },
    async removeShop(sellerId) {
      const st = load();
      const open = st.requests.filter((r) => r.sellerId === sellerId && ["pending", "accepted", "ready"].includes(r.status)).length;
      if (open) throw new Error(`This shop has ${open} order(s) still in progress. Decline or finish them first (the buyer is refunded when declined), then remove the shop.`);
      st.requests = st.requests.filter((r) => r.sellerId !== sellerId);
      st.sellers = st.sellers.filter((s) => s.id !== sellerId);
      delete st.applications![sellerId];
      save();
      return [];
    },
    async signOut() {},
    resetDemo() {
      state = freshState();
      viewed.clear();
      save();
    },
    subscribe(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
  };
}

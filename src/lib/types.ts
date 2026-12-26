export type Method = "pickup" | "dropoff";
export type Status = "pending" | "accepted" | "ready" | "completed" | "declined" | "cancelled";
export type PaymentStatus = "none" | "awaiting" | "authorized" | "captured" | "canceled" | "refunded";
export type ReviewStatus = "pending" | "approved" | "rejected";
export type PlanStatus = "none" | "trialing" | "active" | "past_due" | "canceled" | "exempt";
export type StatusAction = "accept" | "decline" | "ready" | "complete" | "cancel";

export const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

export interface Place {
  label: string;
  lat: number;
  lng: number;
}

export interface Product {
  id: string;
  sellerId: string;
  name: string;
  priceCents: number;
  category: string;
  artKind: string;
  artColor: string;
  artBg: string;
  imageUrl?: string | null;
  shipCents: number;
  isActive: boolean;
}

/** Public shop info. Location is approximate; the exact pickup address is private. */
export interface Seller {
  id: string;
  slug: string;
  ownerId: string | null;
  name: string;
  town: string;
  lat: number;
  lng: number;
  color: string;
  categories: string[];
  bio: string;
  offersPickup: boolean;
  pickupArea: string;
  pickupDays: string[];
  pickupHours: string;
  offersDropoff: boolean;
  dropoffMiles: number;
  dropoffBaseCents: number;
  dropoffPerMileCents: number;
  views: number;
  isSample: boolean;
  acceptsCards: boolean;
  photoUrl?: string | null;
  /** Juried: shops appear to buyers only once approved. */
  reviewStatus: ReviewStatus;
  reviewNote: string;
  planStatus: PlanStatus;
  /** End of the free months (ISO time), set when the shop is approved. */
  trialEndsAt: string | null;
  /** Approved and on a free month or a paid plan: buyers can see it and send requests. */
  isOpen: boolean;
  products: Product[];
}

export interface SampleSeller
  extends Omit<Seller, "id" | "ownerId" | "isSample" | "acceptsCards" | "photoUrl" | "products" | "reviewStatus" | "reviewNote" | "planStatus" | "trialEndsAt" | "isOpen"> {
  products: Omit<Product, "id" | "sellerId" | "isActive">[];
}

export interface RequestView {
  id: string;
  sellerId: string;
  sellerSlug: string;
  sellerName: string;
  product: Product;
  buyerName: string;
  buyerTown: string;
  qty: number;
  method: Method;
  date: string; // YYYY-MM-DD
  slot: string;
  note: string;
  dropoffAddress: string;
  itemPriceCents: number;
  feeCents: number;
  /** Handed Local's sale fee taken from the maker's payout (card orders). */
  platformFeeCents?: number;
  status: Status;
  paymentStatus: PaymentStatus;
  sellerReply: string;
  buyerSeen: boolean;
  createdAt: number;
  /** Hand-off photo the maker took when handing the order over. */
  handoffPhotoPath?: string | null;
  handoffAt?: number | null;
  /** Only filled for the buyer once a pickup is accepted. */
  pickupAddress?: string | null;
}

export interface NewRequest {
  productId: string;
  qty: number;
  method: Method;
  date: string;
  slot: string;
  note: string;
  buyerName: string;
  buyerTown: string;
  buyerLat: number;
  buyerLng: number;
  dropoffAddress: string;
}

export interface HandoffSettings {
  offersPickup: boolean;
  pickupArea: string;
  pickupAddress: string;
  pickupDays: string[];
  pickupHours: string;
  offersDropoff: boolean;
  dropoffMiles: number;
  dropoffBaseCents: number;
  dropoffPerMileCents: number;
}

export interface NewShop {
  name: string;
  town: string;
  lat: number;
  lng: number;
  category: string;
  bio: string;
  firstItemName: string;
  firstItemPriceCents: number;
  offersPickup: boolean;
  offersDropoff: boolean;
  /** For the jury: website, Instagram, Etsy and so on. */
  links: string;
  /** For the jury: what they make and how. */
  process: string;
}

/** One shop as the admin review page sees it. */
export interface AdminShop {
  id: string;
  slug: string;
  name: string;
  town: string;
  bio: string;
  categories: string[];
  photoUrl: string | null;
  reviewStatus: ReviewStatus;
  reviewNote: string;
  planStatus: PlanStatus;
  trialEndsAt: string | null;
  createdAt: string;
  ownerEmail: string | null;
  links: string;
  process: string;
  productCount: number;
  /** Payouts set up with Stripe (needed before the shop appears). */
  acceptsCards: boolean;
}

export interface NewProduct {
  name: string;
  priceCents: number;
  category: string;
  imageUrl?: string | null;
}

export interface Viewer {
  signedIn: boolean;
  userId: string | null;
  email: string | null;
  displayName: string;
  isAdmin: boolean;
  /** An admin who still has to enter their 2-step sign-in code this session. */
  adminNeedsCode?: boolean;
}

export interface DataStore {
  mode: "demo" | "live";
  getViewer(): Promise<Viewer>;
  listSellers(): Promise<Seller[]>;
  getSeller(slug: string): Promise<Seller | null>;
  recordView(sellerId: string): Promise<void>;
  /** clientSecret is set when the buyer must now pay by card. */
  createRequest(input: NewRequest): Promise<{ requestId: string; clientSecret?: string | null }>;
  /** Card payments (live mode with Stripe only). */
  payments?: {
    sync(requestId: string): Promise<void>;
    status(): Promise<{ configured: boolean; connected: boolean; active: boolean; missing?: string[] }>;
    onboardingUrl(): Promise<string>;
    dashboardUrl(): Promise<string>;
  };
  /** Maker plan billing (live mode with Stripe only). */
  billing?: {
    checkoutUrl(): Promise<string>;
    portalUrl(): Promise<string>;
    sync(): Promise<void>;
  };
  /** Admin review of new shops. */
  listAllShops(): Promise<AdminShop[]>;
  reviewShop(sellerId: string, decision: ReviewStatus, note: string): Promise<void>;
  /** Admin: delete a shop completely. Returns notes about anything that needs a manual step. */
  removeShop(sellerId: string): Promise<string[]>;
  myRequests(): Promise<RequestView[]>;
  markMyRequestsSeen(): Promise<void>;
  /** Shops the viewer can manage. Demo: every shop. Live: the one they own. */
  myShops(): Promise<Seller[]>;
  shopRequests(sellerId: string): Promise<RequestView[]>;
  privatePickupAddress(sellerId: string): Promise<string>;
  /** "complete" needs the hand-off photo (already shrunk); saving it charges the buyer's card. */
  setStatus(requestId: string, action: StatusAction, reply?: string, handoffPhoto?: Blob): Promise<void>;
  /** A viewable link for a hand-off photo (private: only the order's maker and buyer). */
  handoffPhotoUrl(path: string): Promise<string | null>;
  updateSettings(sellerId: string, settings: HandoffSettings): Promise<void>;
  createShop(input: NewShop): Promise<Seller>;
  addProduct(sellerId: string, input: NewProduct): Promise<void>;
  setProductActive(productId: string, active: boolean): Promise<void>;
  /** Upload a (already shrunk) photo for a shop and return its public address. */
  uploadPhoto(sellerId: string, photo: Blob): Promise<string>;
  setProductPhoto(productId: string, url: string | null): Promise<void>;
  setShopPhoto(sellerId: string, url: string | null): Promise<void>;
  signOut(): Promise<void>;
  resetDemo?(): void;
  /** Called after any change so screens can reload. Returns an unsubscribe function. */
  subscribe(cb: () => void): () => void;
}

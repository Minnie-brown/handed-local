// Buyer sends a request. The database checks the rules and works out the fee.
// If the shop takes cards, we also start a card hold and return its client secret.
import { admin, body, caller, handle, HttpError, json, limit, must, PLATFORM_FEE_PERCENT, rpc, SALE_FEE_DURING_FREE_MONTHS, stripe, uuid } from "@/lib/server";

export const runtime = "nodejs";

interface Body {
  productId: string; qty: number; method: string; date: string; slot: string; note: string;
  buyerName: string; buyerTown: string; buyerLat: number; buyerLng: number; dropoffAddress: string;
}

export const POST = handle(async (req: Request) => {
  const { user, db } = await caller(req);
  await limit(user.id, "api_request", 20, 3600);
  const b = await body<Body>(req);
  const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
  if (!Number.isInteger(b.qty) || b.qty! < 1 || b.qty! > 20) throw new HttpError(400, "Quantity must be between 1 and 20.");
  if (b.method !== "pickup" && b.method !== "dropoff") throw new HttpError(400, "Choose pickup or drop-off.");
  if (typeof b.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(b.date)) throw new HttpError(400, "Pick a date.");
  const lat = num(b.buyerLat), lng = num(b.buyerLng);
  if (lat === null || lng === null || Math.abs(lat) > 90 || Math.abs(lng) > 180) throw new HttpError(400, "Set your area first.");
  const id = await rpc<string>(db, "create_request", {
    p_product_id: uuid(b.productId), p_qty: b.qty, p_method: b.method, p_date: b.date, p_slot: text(b.slot, 80),
    p_note: text(b.note, 500), p_buyer_name: text(b.buyerName, 80), p_buyer_town: text(b.buyerTown, 80),
    p_buyer_lat: lat, p_buyer_lng: lng, p_dropoff_address: text(b.dropoffAddress, 200),
  });

  const r = await must(admin().from("requests")
    .select("id, qty, item_price_cents, fee_cents, payment_status, seller_id, seller:sellers(name, plan_status, trial_ends_at), product:products(name)")
    .eq("id", id).single()) as unknown as {
      id: string; qty: number; item_price_cents: number; fee_cents: number; payment_status: string; seller_id: string;
      seller: { name: string; plan_status: string; trial_ends_at: string | null } | null; product: { name: string } | null;
    };
  if (r.payment_status !== "awaiting") return json({ requestId: id });

  try {
    const acct = await must(admin().from("seller_stripe").select("stripe_account_id").eq("seller_id", r.seller_id).single()) as { stripe_account_id: string };
    const amount = r.item_price_cents * r.qty + r.fee_cents;
    // Handed Local's sale fee, on the item price only (not the drop-off fee).
    // Founding shops pay none. During the free months it applies unless switched off.
    const inFreeMonths = r.seller?.plan_status !== "active" && r.seller?.plan_status !== "past_due"
      && !!r.seller?.trial_ends_at && new Date(r.seller.trial_ends_at).getTime() > Date.now();
    const feePercent = r.seller?.plan_status === "exempt" || (inFreeMonths && !SALE_FEE_DURING_FREE_MONTHS) ? 0 : PLATFORM_FEE_PERCENT;
    const fee = Math.round((r.item_price_cents * r.qty * feePercent) / 100);
    const pi = await stripe().paymentIntents.create(
      {
        amount,
        currency: "usd",
        // Charged right away. Declined or cancelled orders are refunded.
        allowed_payment_method_types: ["card"],
        ...(fee > 0 ? { application_fee_amount: fee } : {}),
        transfer_data: { destination: acct.stripe_account_id },
        description: `${r.product?.name ?? "Item"} × ${r.qty} from ${r.seller?.name ?? "a maker"} (Handed Local)`,
        metadata: { request_id: id },
      },
      { idempotencyKey: `pi-${id}` },
    );
    await must(admin().from("requests").update({ payment_intent_id: pi.id, platform_fee_cents: fee }).eq("id", id));
    return json({ requestId: id, clientSecret: pi.client_secret });
  } catch (e) {
    // Don't leave a request the maker can never see.
    await admin().from("requests").update({ status: "cancelled" }).eq("id", id);
    throw e;
  }
});

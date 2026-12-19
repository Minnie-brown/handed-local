// Buyer sends a request. The database checks the rules and works out the fee.
// If the shop takes cards, we also start a card hold and return its client secret.
import { admin, caller, handle, json, must, PLATFORM_FEE_PERCENT, rpc, stripe } from "@/lib/server";

export const runtime = "nodejs";

interface Body {
  productId: string; qty: number; method: string; date: string; slot: string; note: string;
  buyerName: string; buyerTown: string; buyerLat: number; buyerLng: number; dropoffAddress: string;
}

export const POST = handle(async (req: Request) => {
  const { db } = await caller(req);
  const b = (await req.json()) as Body;
  const id = await rpc<string>(db, "create_request", {
    p_product_id: b.productId, p_qty: b.qty, p_method: b.method, p_date: b.date, p_slot: b.slot,
    p_note: b.note, p_buyer_name: b.buyerName, p_buyer_town: b.buyerTown,
    p_buyer_lat: b.buyerLat, p_buyer_lng: b.buyerLng, p_dropoff_address: b.dropoffAddress,
  });

  const r = await must(admin().from("requests")
    .select("id, qty, item_price_cents, fee_cents, payment_status, seller_id, seller:sellers(name), product:products(name)")
    .eq("id", id).single()) as unknown as {
      id: string; qty: number; item_price_cents: number; fee_cents: number; payment_status: string; seller_id: string;
      seller: { name: string } | null; product: { name: string } | null;
    };
  if (r.payment_status !== "awaiting") return json({ requestId: id });

  try {
    const acct = await must(admin().from("seller_stripe").select("stripe_account_id").eq("seller_id", r.seller_id).single()) as { stripe_account_id: string };
    const amount = r.item_price_cents * r.qty + r.fee_cents;
    const fee = Math.round((amount * PLATFORM_FEE_PERCENT) / 100);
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

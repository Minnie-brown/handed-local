import type { Metadata } from "next";
import Link from "next/link";
import { FREE_MONTHS, PLAN_PRICE, SALE_FEE_DURING_FREE_MONTHS, SALE_FEE_PERCENT } from "@/lib/pricing";

export const metadata: Metadata = { title: "How it works · Handed Local" };

// Read on the server when the site is built, so it always matches the real fee.
const FEE = SALE_FEE_PERCENT;

const FAQ: [string, React.ReactNode][] = [
  ["Do buyers pay anything to use Handed Local?", "No. Buyers pay only the maker's price, plus a drop-off fee if they choose drop-off. There's no shipping and no service fee."],
  ["Where do pickups happen?", "Wherever the maker sets: a porch, a studio, a market stall. Buyers see the general area on the map. The exact address is shared only after the maker accepts a request."],
  ["When is a buyer's card charged?", "When they send a request. If the maker declines, or the buyer cancels before the maker accepts, the payment is refunded in full. At hand-off the maker takes a photo as proof of delivery."],
  ["How do makers get paid?", "Through Stripe, the same payment company used by millions of online shops. Every order is paid by card in the app. Makers connect a free Stripe account from the Seller hub, and the money from each hand-off goes to their bank."],
  ["Is Handed Local juried?", "Yes. Every maker applies and is reviewed before their shop appears on the map, so everything you find here is handmade by a local maker. Resellers and mass-produced goods aren't accepted."],
  ["When do the free months start?", `On the day a maker's shop is approved. After ${FREE_MONTHS} months the plan is ${PLAN_PRICE} a month, and makers add a card in the Seller hub to keep their shop on the map.`],
  ["Can makers cancel the plan?", `Yes, any time from the Seller hub. ${SALE_FEE_DURING_FREE_MONTHS ? "The monthly plan isn't charged" : "Nothing is charged, no plan and no sale fees,"} during the first ${FREE_MONTHS} months.`],
  ...(FEE > 0
    ? [["What is the sale fee?", `Handed Local keeps ${FEE}% of the item price on each card order${SALE_FEE_DURING_FREE_MONTHS ? ", including during the free months" : " after the free months"}. It's taken out before the money reaches the maker's bank, and it isn't charged on the drop-off fee. Handed Local pays Stripe's card processing fees. If an order is refunded, the fee is refunded too.`] as [string, React.ReactNode]]
    : []),
  ["Which areas are covered?", "We're starting in Monmouth County, New Jersey, around Hazlet, Keyport, Holmdel, Middletown and Red Bank, and growing town by town."],
];

export default function HowItWorks() {
  return (
    <div className="info">
      <section className="info-intro card">
        <h2>Handmade, handed over</h2>
        <p>
          Handed Local helps you find handmade makers in your own neighborhood. Instead of paying for shipping, you pick
          up your order on the maker&apos;s porch or have them drop it at your door. Makers get found by neighbors, and
          buyers meet the person who made it.
        </p>
      </section>

      <div className="info-cols">
        <section className="card info-steps">
          <span className="kicker pink">For buyers</span>
          <h3>Find it nearby</h3>
          <ol>
            <li><b>Browse the map.</b> See makers within a few miles of you, by category.</li>
            <li><b>Send a request.</b> Pick an item, choose pickup or drop-off, and a day that works.</li>
            <li><b>The maker replies.</b> Once they accept, you get the pickup spot or a drop-off time.</li>
            <li><b>Pay and collect.</b> You pay by card when you request, and you&apos;re refunded if the maker declines. The maker snaps a photo at hand-off as proof of delivery.</li>
          </ol>
          <Link className="btn" href="/">Find makers near you</Link>
        </section>

        <section className="card info-steps">
          <span className="kicker sky">For makers</span>
          <h3>Get found by neighbors</h3>
          <ol>
            <li><b>Apply.</b> Tell us about your work. Every shop is reviewed so buyers know it&apos;s truly handmade.</li>
            <li><b>Set up your shop.</b> Add your items and photos, and set your pickup days and hours.</li>
            <li><b>Choose how far you&apos;ll go.</b> Offer porch pickup, local drop-off, or both, with your own drop-off fee.</li>
            <li><b>Accept the requests you want.</b> Your exact address stays private until you accept.</li>
            <li><b>Get paid, snap the hand-off.</b> Buyers pay up front, the money goes to your bank through Stripe, and a quick photo at hand-off records the delivery.</li>
          </ol>
          <Link className="btn" href="/join">Apply as a maker</Link>
        </section>
      </div>

      <section className="pricing">
        <h2 className="sec">Pricing</h2>
        <div className="info-cols">
          <div className="card price-card">
            <span className="kicker yellow">Buyers</span>
            <div className="big">Free</div>
            <p className="meta">No sign-up fee, no shipping, no service fee. You pay the maker&apos;s price.</p>
          </div>
          <div className="card price-card feature">
            <span className="kicker pink">Maker plan</span>
            <div className="big">{FREE_MONTHS} months free</div>
            {!SALE_FEE_DURING_FREE_MONTHS && <p className="meta" style={{ margin: 0 }}>No monthly charge and no sale fees.</p>}
            <p className="meta">Juried: apply, and your free months start when you&apos;re approved.</p>
            <p><b>Then {PLAN_PRICE} a month{FEE > 0 ? ` + ${FEE}% per sale` : ""}.</b> Cancel any time.</p>
            <ul>
              <li>Your shop on the local map</li>
              <li>Unlimited items and photos</li>
              <li>Pickup and drop-off requests</li>
              <li>Card payments paid out to your bank</li>
            </ul>
            {FEE > 0 ? (
              <p className="meta">
                {FEE}% of the item price on each sale{SALE_FEE_DURING_FREE_MONTHS ? ", starting with your first sale" : " after the free months"}. No fee on drop-off charges, and Handed Local pays the card processing fees.
              </p>
            ) : (
              <p className="meta">No fee per sale. You keep the full price of every order.</p>
            )}
            <Link className="btn" href="/join">Apply to sell</Link>
          </div>
        </div>
      </section>

      <section className="card info-safe">
        <span className="kicker mint">Safety and privacy</span>
        <h3>Built for meeting neighbors</h3>
        <ul>
          <li>Shops appear on the map at the neighborhood level, never at an exact home.</li>
          <li>Exact pickup addresses are shared only with buyers a maker has accepted.</li>
          <li>Card details are handled by Stripe and never stored by Handed Local.</li>
          <li>Makers choose which requests to accept, and when.</li>
        </ul>
      </section>

      <section>
        <h2 className="sec">Questions</h2>
        <div className="faq">
          {FAQ.map(([q, a]) => (
            <details key={q} className="card">
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}

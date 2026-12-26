# Turning on card payments (Stripe Connect)

This guide is written for the shop owner, not a developer. Do it in **test
mode** first. Nothing real is charged in test mode.

## How payments work in Handed Local

1. A maker connects Stripe from their **Seller hub** (name, a few identity
   details, and the bank account for payouts). Every order is paid by card in
   the app, so a shop stays hidden from buyers until its maker has done this
   (after running `0006_cards_required.sql`). This includes LULILY Designs.
2. A buyer requests an item and **pays by card right away**. Only then does
   the maker see the request.
3. The maker declines, or the buyer cancels before the maker accepts: the
   payment is **refunded** in full (and taken back from the maker's payout).
4. At hand-off the maker taps **Take hand-off photo** and snaps a photo of the
   item at the pickup spot or the buyer's door. The photo is saved privately
   (only that maker and buyer can see it) as proof of delivery, and the order
   is marked complete. The maker gets the total minus Handed Local's 8% sale
   fee on the item price (sent to their Stripe balance when the buyer pays).
   No sale fee during a maker's 3 free months, none on drop-off charges, and
   none for the founding LULILY shop. Stripe's own processing fee
   (about 2.9% + 30¢ in the US) is paid by Handed Local's Stripe account, and
   isn't returned by Stripe when an order is refunded.

## Keys: what's safe and what's secret

| Key | Looks like | Where it goes | Secret? |
| --- | --- | --- | --- |
| Stripe publishable key | `pk_test_…` | Vercel | No, it's public |
| Stripe secret key | `sk_test_…` | Vercel only | **Yes** |
| Stripe webhook signing secret | `whsec_…` | Vercel only | **Yes** |
| Supabase secret key | `sb_secret_…` | Vercel only | **Yes** |

Never paste a secret key into chat, email, GitHub or a document. If one leaks,
"roll" (replace) it in Stripe or Supabase and update Vercel.

---

## Part 1. Set up Stripe Connect (test mode)

1. Sign in at [dashboard.stripe.com](https://dashboard.stripe.com). Make sure
   **Test mode** is on (the toggle or "Sandbox" at the top).
2. In the search bar, type **Connect** and open it. Click **Get started**.
3. When asked how your platform works, choose **Marketplace** (buyers pay
   through your platform and you pay out sellers).
4. Finish the **platform profile** questions. When Stripe asks who covers
   losses and fees for connected accounts, choose **your platform**
   (Handed Local). The app sets up accounts this way, with the Express dashboard.

## Part 2. Run the database update (Supabase)

1. Open [`supabase/migrations/0002_payments.sql`](../supabase/migrations/0002_payments.sql)
   on GitHub and click **Copy raw file**.
2. In Supabase, open **SQL Editor → New query**, paste, click **Run**.
3. You should see **Success. No rows returned.**

(New projects don't need this step: `setup.sql` already includes it.)

## Part 3. Copy your Supabase secret key

1. In Supabase, open **Project Settings → API Keys**.
2. Under **Secret keys**, click **+ Add new secret key**, name it `vercel`,
   and copy it. It starts with `sb_secret_`.
3. Don't save it anywhere else. You'll paste it straight into Vercel in Part 5.

## Part 4. Create the Stripe webhook

This lets Stripe tell the app when a card is held, charged or released.

1. In Stripe (still in test mode), search **Webhooks** and open
   **Developers → Webhooks** (sometimes called **Event destinations**).
2. Click **Add destination** (or **Add endpoint**).
3. Choose events from **Your account** (not "Connected accounts").
4. Select these 3 events:
   - `payment_intent.amount_capturable_updated`
   - `payment_intent.succeeded`
   - `payment_intent.canceled`
   - `customer.subscription.created`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
5. Choose **Webhook endpoint** and set the URL to
   `https://www.handedlocal.com/api/stripe/webhook`
6. Save. Then open the new destination and click **Reveal** next to
   **Signing secret**. Copy it. It starts with `whsec_`.

## Part 5. Add the keys to Vercel

1. In Vercel, open the **handed-local** project → **Settings → Environment Variables**.
2. Add each of these (leave "All Environments" ticked):

   | Name | Value |
   | --- | --- |
   | `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Stripe → Developers → API keys → **Publishable key** (`pk_test_…`) |
   | `STRIPE_SECRET_KEY` | Stripe → Developers → API keys → **Secret key**, click Reveal (`sk_test_…`) |
   | `STRIPE_WEBHOOK_SECRET` | the `whsec_…` from Part 4 |
   | `SUPABASE_SECRET_KEY` | the `sb_secret_…` from Part 3 |
   | `NEXT_PUBLIC_SITE_URL` | `https://www.handedlocal.com` |
   | `PLATFORM_FEE_PERCENT` | optional. Leave it out to use the standard 8% sale fee. Set a number only to change it (`0` turns it off). |

3. Go to **Deployments**, open the menu (**⋯**) on the newest one and click
   **Redeploy**. New keys only take effect after a redeploy.

## Part 6. Try it in test mode

1. On the site, sign in and open **Seller hub**. In **Card payments**, click
   **Set up payouts with Stripe**.
2. Stripe's test onboarding opens. Use Stripe's test values: phone
   `000 000 0000`, SMS code `000000`, SSN last 4 `0000`, date of birth
   `01/01/1901`, routing `110000000`, account `000123456789`. Any address works.
3. Back in the hub, the card should say **You're taking card payments**.
4. In a private browser window, sign up as a second person and request an
   item from your shop. Pay with test card `4242 4242 4242 4242`, any future
   date, any 3-digit code, any ZIP.
5. In Stripe → **Payments**, the payment already shows as succeeded, with a
   transfer to your connected account. In your hub, accept the request, then
   tap **Take hand-off photo** and pick any photo. The order shows as
   Completed with the photo.
6. Try a refund: send another request, then **Decline** it. In Stripe →
   **Payments**, it shows as refunded.

## Part 6b. The Maker plan ($9.99 a month + 8% per sale)

Makers get 3 completely free months from the day you approve them (no plan
charge and no sale fee). After that it's $9.99 a month plus 8% of each sale.
In the Seller hub they tap **Add a card**, which opens a Stripe checkout page.
Stripe keeps the rest of their free months as a trial, then charges monthly.

One-time setup in Stripe (test mode first):

1. Make sure the webhook from Part 4 also has the three
   `customer.subscription.…` events. To add them: **Developers → Webhooks →**
   your endpoint **→ ⋯ → Update details → Select events**.
2. Go to **Settings → Billing → Customer portal** and click **Save** (the
   defaults are fine). This is the page makers use to change their card or
   cancel. Turn on "Customers can cancel subscriptions" if it's off.

Test it: approve a test shop on the Review shops page, sign in as that maker,
tap **Add a card** in the Seller hub, and pay with `4242 4242 4242 4242`. The
plan box should say "Free until …" and "Your card is saved". You'll find the
subscription in Stripe under **Billing → Subscriptions**.

## Part 7. Going live (real money)

Do these in order. Never paste a secret key (`sk_live_…`, `whsec_…`, Supabase
secret key) into a chat, an email or a file. Only type it into Vercel.

1. **Activate Stripe.** In Stripe, switch the **Test mode** toggle off. Stripe
   asks you to finish your account: business details, your ID, and the bank
   account where Handed Local's own money (plans and sale fees) goes.
2. **Finish Connect in live mode.** Go to **Connect** and complete the
   platform profile Stripe shows you (same answers as in test mode: makers get
   Express accounts and Handed Local is the platform). Add your logo and pink
   colour under **Settings → Connect → Branding** so makers see your brand.
3. **Copy the live keys.** **Developers → API keys** (live mode). You'll need
   the **Publishable key** (`pk_live_…`) and the **Secret key** (`sk_live_…`).
4. **Make the live webhook.** **Developers → Webhooks → Add endpoint** (live mode):
   - Endpoint URL: `https://www.handedlocal.com/api/stripe/webhook`
   - Events (6): `payment_intent.amount_capturable_updated`,
     `payment_intent.succeeded`, `payment_intent.canceled`,
     `customer.subscription.created`, `customer.subscription.updated`,
     `customer.subscription.deleted`
   - After saving, reveal the **Signing secret** (`whsec_…`).
5. **Save the Customer portal.** **Settings → Billing → Customer portal**
   (live mode). Turn on "Cancel subscriptions" and "Update payment methods",
   then press **Save**. Live mode has its own copy of this setting.
6. **Nothing to create for the plan.** The app makes the $9.99/month price
   itself, so you don't need to add a product or price in Stripe.
7. **Put the live values in Vercel.** Project → **Settings → Environment
   Variables**, edit these three (Production):
   | Name | New value |
   |---|---|
   | `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | `pk_live_…` |
   | `STRIPE_SECRET_KEY` | `sk_live_…` (mark Sensitive) |
   | `STRIPE_WEBHOOK_SECRET` | live `whsec_…` (mark Sensitive) |

   Leave `PLATFORM_FEE_PERCENT` unset (the standard 8% sale fee). Leave the Supabase
   values as they are.
8. **Redeploy.** **Deployments → ⋯ on the newest → Redeploy.** Keys only take
   effect after a redeploy.
9. **Clear the test leftovers.** Test-mode Stripe accounts, customers and
   payments don't exist in live mode, so remove them. In Supabase **SQL Editor**:
   ```sql
   delete from public.requests;          -- test orders
   delete from public.seller_billing;    -- test plan customers
   delete from public.seller_stripe;     -- test payout connections
   update public.sellers set accepts_cards = false;
   ```
   Your shops, items, photos and admin access stay. Shops are hidden until
   step 10 is done.
10. **Set up payouts again.** Sign in, open **Seller hub → Shop settings →
    Set up payouts with Stripe**, and fill it in with real details and a real
    bank account. Every maker who connected in test mode does this again.
11. **Do one real test.** Request a cheap item with your own card, decline it,
    and check the refund in Stripe (**Payments**). Then request again, accept,
    take the hand-off photo, and check the payout to the maker's bank.

Search engines stay blocked until you set `ALLOW_SEARCH_ENGINES=true` in Vercel
and redeploy (see SETUP.md).

## Refunds

After a hand-off, refund from Stripe → **Payments** → the payment → **Refund**.
On these payments Stripe offers to also take the maker's share back from their
account and to return your fee. Choose what's fair for that case.

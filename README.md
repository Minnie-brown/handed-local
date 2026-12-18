# Handed Local

Handmade, handed over. A local marketplace where buyers find handmade makers
nearby and request a **pickup** or a **drop-off** instead of paying for
shipping. Makers get found by neighbors and choose when and how far they'll
hand things over.

**Setting it up for real?** Start with [docs/SETUP.md](docs/SETUP.md). It's a
plain-language, click-by-click guide.

## What works today

- **Find makers:** pick your town (or use your location), a radius and a
  category; makers show on a map and in a list sorted by distance.
- **Shop pages** with items, pickup hours and the drop-off fee for your distance.
- **Request a pickup or drop-off**, with the fee and the shipping you skip.
- **My requests:** status and the maker's reply. The exact pickup address
  appears only after the maker accepts.
- **Seller hub:** accept or decline, mark ready, mark handed over; set pickup
  days, hours, private pickup address, drop-off range and fees; add or hide
  items; upload item photos and a shop photo (shrunk in the browser, stored
  in Supabase Storage).
- **Join as a maker** to create a shop.
- **Accounts** (email and password, or an emailed sign-in link).
- **Card payments (Stripe Connect):** makers connect Stripe from the Seller
  hub; the buyer's card is held at request and charged at hand-over, with a
  platform fee. Makers without Stripe are paid at hand-off. See
  [docs/STRIPE.md](docs/STRIPE.md).

Real street maps and notifications are next (see the end of SETUP.md).

## Two modes

| | Demo mode | Live mode |
| --- | --- | --- |
| When | No Supabase keys set | `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` set |
| Data | LULILY Designs and sample requests in the browser's localStorage | Shared Supabase Postgres database |
| Accounts | You're a buyer and can act as any shop | Real sign-up and sign-in |

## Run it on a computer

Needs [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install
cp .env.example .env.local   # optional: add Supabase values for live mode
npm run dev                  # open http://localhost:3000
```

## How it's built

- **Next.js** (App Router, TypeScript), deployable to Vercel.
- **Supabase** for accounts and Postgres. The browser talks to Supabase
  directly; the database enforces every rule:
  - Row level security on every table. Anyone can read listed shops and active
    items; requests are visible only to the buyer and the shop.
  - Map pins are approximate (town level, nudged). The exact pickup address is
    in `seller_private`, readable only by the owner and by buyers with an
    accepted pickup.
  - Requests can't be written directly. `create_request()` checks pickup days,
    drop-off range and unclaimed shops and works out the fee on the server;
    `update_request_status()` allows only valid steps for the right person.
- `src/lib/types.ts` defines one `DataStore` interface with two versions:
  `demo-store.ts` (localStorage) and `live-store.ts` (Supabase).

```
src/app/             pages: browse (/), /shop/[slug], /requests, /hub, /join, /login
src/app/api/         server routes: requests (create, status, payment sync), Stripe onboarding + webhook
src/components/      map, request dialog, request card, header, item art
src/lib/             data stores, sample data, helpers; server.ts + payments.ts are server-only
supabase/migrations/ database tables, rules and functions
supabase/seed.sql    LULILY Designs starter shop (generated)
supabase/setup.sql   migrations + seed in one file to paste into Supabase (generated)
supabase/tests/      security rule checks for a local Postgres
scripts/             seed generator, database test runner
```

### Changing the database

Add a new numbered file in `supabase/migrations/`, then run
`npm run seed:sql` to rebuild `setup.sql`. To check the security rules on a
local Postgres:

```bash
PGHOST=localhost PGUSER=postgres scripts/test-db.sh
```

Lines in the output marked `ERROR` that match an `expect` comment in
`supabase/tests/10_security_rules.sql` are the rules doing their job.

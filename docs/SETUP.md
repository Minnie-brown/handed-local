# Setting up Handed Local

This guide is written for the shop owner, not a developer. Each part says
where to click and what to copy. Do them in order. You only do this once.

**Never paste these anywhere public, including chat:** your Supabase database
password, or any key that starts with `sb_secret_` (older projects call it the
`service_role` key). The app never needs them.

The two values the app does need, the **Project URL** and the **publishable
key**, are safe. They end up inside the website anyway, and the database's
security rules decide what anyone can see.

---

## Part 1. Create the database tables (Supabase)

You need a Supabase project first. If you don't have one, sign up free at
[supabase.com](https://supabase.com) and click **New project**.

1. Open your project in Supabase.
2. In the left sidebar, click **SQL Editor**.
3. Click **New query** (or the **+** button).
4. Open [`supabase/setup.sql`](../supabase/setup.sql) here on GitHub, click the
   **Copy raw file** button (two overlapping squares, top right of the file).
5. Paste it into the Supabase query box and click **Run**.
6. You should see **Success. No rows returned**. If you see a red error, copy
   the error text (not your keys) and send it to Claude.

To check it worked: click **Table Editor** in the sidebar. You should see
`sellers` with one shop, LULILY Designs, and `products` with its 6 items.

> Run `setup.sql` only once. If you need to re-add the LULILY starter shop
> later, run `supabase/seed.sql` instead. It skips shops that already exist.

## Part 2. Copy your two public values

1. In Supabase, click the **Connect** button at the top of the project, or go
   to **Project Settings → API Keys**.
2. Copy the **Project URL**. It looks like `https://abcdefgh.supabase.co`.
3. Copy the **publishable key**. It starts with `sb_publishable_`.
   (Older projects show an **anon public** key instead. That works too.)

Keep them handy for Part 3.

## Part 3. Put the app online (Vercel, free)

1. Sign up at [vercel.com](https://vercel.com) with **Continue with GitHub**.
2. Click **Add New… → Project**, find **handed-local**, and click **Import**.
   If you don't see it, click **Adjust GitHub App Permissions** and allow the
   `handed-local` repository.
3. Open **Environment Variables** on the import screen and add two:

   | Name | Value |
   | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | your Project URL from Part 2 |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | your publishable key from Part 2 |

4. Click **Deploy**. After a minute or two you get a web address like
   `handed-local.vercel.app`. Copy it.

If you skip the two variables, the site still works in **demo mode**, with
sample data saved only in each visitor's browser.

## Part 4. Tell Supabase your web address

This makes sign-up emails link back to your site instead of `localhost`.

1. In Supabase, go to **Authentication → URL Configuration**.
2. Set **Site URL** to your Vercel address, for example
   `https://handed-local.vercel.app`.
3. Under **Redirect URLs**, click **Add URL** and add the same address with
   `/**` on the end, for example `https://handed-local.vercel.app/**`.
4. Click **Save**.

## Part 5. Try it

1. Open your site and click **Sign in → Create account**. Confirm the email
   Supabase sends you.
2. Connect the LULILY Designs shop to your account (see below).
3. In **Seller hub**, set your exact pickup address. Only buyers you accept
   will ever see it.
4. To test the buyer side, sign up a second account in a private browser
   window and send your shop a request.

### Claiming the LULILY Designs shop

The LULILY Designs starter shop has no owner yet, so it can't take requests.
After you've created your account, run this in the Supabase **SQL Editor**,
with your sign-up email in place of the example:

```sql
update public.sellers
   set owner_id = (select id from auth.users where email = 'you@example.com'),
       is_sample = false
 where slug = 'lulily-designs';
insert into public.seller_private (seller_id)
select id from public.sellers where slug = 'lulily-designs'
on conflict do nothing;
```

Then open **Seller hub** and it will be yours.

### If you set up before December 17, 2026

An earlier version of `setup.sql` also added 11 made-up sample shops. Remove
them in the **SQL Editor**. This deletes only shops marked as samples that
nobody owns, so LULILY Designs and any real maker stay:

```sql
delete from public.sellers where is_sample and owner_id is null;
```

## Updates after first setup

If you set up the database before these features were added, run each of
these once in the Supabase **SQL Editor** (Copy raw file, paste, Run). New
setups don't need them because `setup.sql` already includes everything.

| Feature | File |
| --- | --- |
| Card payments | [`supabase/migrations/0002_payments.sql`](../supabase/migrations/0002_payments.sql) |
| Maker photos | [`supabase/migrations/0003_photos.sql`](../supabase/migrations/0003_photos.sql) |
| Server access for payments | [`supabase/migrations/0004_server_grants.sql`](../supabase/migrations/0004_server_grants.sql) |
| Juried shops and Maker plan | [`supabase/migrations/0005_jury_and_plan.sql`](../supabase/migrations/0005_jury_and_plan.sql) |
| Card payment required for every order | [`supabase/migrations/0006_cards_required.sql`](../supabase/migrations/0006_cards_required.sql) |
| Pay up front + hand-off photos | [`supabase/migrations/0007_handoff_photos.sql`](../supabase/migrations/0007_handoff_photos.sql) |
| Security: admin 2-step code, rate limits | [`supabase/migrations/0008_security.sql`](../supabase/migrations/0008_security.sql) |
| Remove shop (Review shops page) | [`supabase/migrations/0009_remove_shop.sql`](../supabase/migrations/0009_remove_shop.sql) |

## Make yourself an admin (to review new shops)

Handed Local is juried: a new shop stays hidden until an admin approves it on
the **Review shops** page (`/admin`). To make your account an admin, run this
once in the Supabase **SQL Editor**, with the email you sign in to the site with:

```sql
insert into public.admins (user_id)
select id from auth.users where email = 'YOUR-SIGN-IN-EMAIL';
```

Reload the site and a **Review shops** tab appears in the menu.

---

## What's next

These come later, each with its own guide:

- **Payments (Stripe Connect):** see [STRIPE.md](STRIPE.md).
- **Real street maps and address search (Mapbox).** Today the map is a simple
  drawing centered on the buyer's town.
- **Email or text alerts** when a request comes in or is accepted.
- **Importing items from Shopify.**

## Showing up in Google (off for now)

The site is hidden from search engines: every page says "noindex", and robots.txt asks crawlers to stay out. People with the link can still visit.

When you're ready to be found: in Vercel go to your project → **Settings → Environment Variables**, add `ALLOW_SEARCH_ENGINES` with the value `true`, save, then **Deployments → ⋯ → Redeploy**. To hide it again, delete that setting and redeploy.

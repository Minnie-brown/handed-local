# Keeping Handed Local secure

This page lists what the app already does to protect makers, buyers and money,
and the settings only you can turn on in each service's website.

**Golden rule:** never paste a secret key or password into a chat, email, text,
document or GitHub. Secret keys go only into Vercel's Environment Variables.

## What the app does for you

**Accounts and data**
- Every table in the database has row-level rules. Buyers only see their own
  requests. Makers only see requests to their own shop. A shop's pickup address
  is shown only to a buyer whose request was accepted. Strangers see neither.
- Hand-off photos are private. Only that order's maker and buyer can open them,
  through a link that expires after an hour.
- Card details never touch Handed Local. Stripe's own secure form takes them.
- The secret keys for Supabase and Stripe stay on the server and are never sent
  to anyone's browser.
- Stripe's messages to the site (the webhook) are checked with a signature, so
  nobody can fake a "paid" message.

**Admin protection**
- The Review shops page needs **2-step sign-in**: your password plus a 6-digit
  code from an authenticator app on your phone. Even with your password, nobody
  can approve shops without your phone.

**Stopping abuse**
- Rate limits per account: at most 15 card requests an hour, 60 new items an
  hour, 10 application changes a day, and limits on payout, plan and order
  actions. Too many tries get a polite "please wait" message.
- Every form has size limits, both in the page and in the database.
- Error messages don't show internal details to visitors. Full details go to
  Vercel's logs only.

**Browser protection (security headers)**
- The browser only loads code from Handed Local, Supabase and Stripe
  (Content Security Policy). Injected code can't load from elsewhere.
- Other sites can't show Handed Local inside a frame, which stops "click-jacking".
- The site is always on https (HSTS).
- Sign-in links can only send people to pages on Handed Local. They can't be
  used to bounce people to a look-alike site.

## Your to-do list (about 30 minutes, once)

### 1. Turn on 2-step login for every account that runs the site
Anyone who gets into one of these could take over the site, so use an
authenticator app (not text messages) where you can:

| Account | Where |
| --- | --- |
| The email you sign in with everywhere | Its security settings. **Do this first**, because every password reset goes there. |
| Supabase | Avatar (top right) → **Account preferences** → Multi-factor authentication |
| Vercel | **Account Settings** → **Authentication** → Two-Factor Authentication |
| Stripe | Avatar → **Profile** → Two-step authentication |
| GitHub | Avatar → **Settings** → **Password and authentication** |
| GoDaddy | **Account Settings** → **Login & PIN** → 2-Step Verification. Also turn on **Domain Protection** for handedlocal.com, so nobody can move the domain. |

Save each service's backup codes somewhere safe and offline, such as printed
in a drawer.

### 2. Supabase settings (Authentication section)
Menu names move around now and then. If you can't find one, search the
dashboard for the setting's name.
- **Sign In / Providers → Email:** keep **Confirm email** on. Turn on **Secure
  email change** and **Secure password change**.
- **Passwords** (sometimes called Password security): set the minimum length
  to **10** and require letters and digits.
- **URL Configuration:** Site URL `https://www.handedlocal.com`. In Redirect
  URLs, keep only `https://www.handedlocal.com/**` and remove anything with
  `localhost`.
- **Multi-Factor:** make sure **TOTP (app authenticator)** is enabled. It is on
  by default, and the admin 2-step sign-in needs it.
- **Rate Limits:** leave the defaults.
- Then open **Advisors → Security Advisor** and press **Rerun**. It should show
  no errors.

### 3. Vercel settings
- In **Settings → Environment Variables**, tick **Sensitive** on
  `SUPABASE_SECRET_KEY`, `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET`.
  Sensitive values can't be read back, even by someone who gets into your Vercel
  account. You may need to delete and re-add each one to tick it.
- **Settings → Deployment Protection:** keep **Vercel Authentication** on for
  preview deployments, so only you can open unfinished versions.
- **Firewall → Bot Management:** turn on the bot protection that's offered
  for free.

### 4. Stripe settings
- **Radar** (fraud screening) is on by default. Under **Radar → Rules**, keep
  the rules that block payments when the card's CVC or postal code check fails.
- Under **Settings → Team**, only you should be listed unless you've invited
  someone on purpose.

### 5. Your admin 2-step code
After the update is live, open **Review shops** (`/admin`). Press **Turn on
2-step sign-in** and follow the steps. From then on, the page asks for the
6-digit code each time you sign in.

**Lost your phone?** In Supabase **SQL Editor**, run this with your email.
Then set the 2-step sign-in up again on your new phone:
```sql
delete from auth.mfa_factors
where user_id = (select id from auth.users where email = 'you@example.com');
```

## If a key ever leaks
If you think a secret key was seen by someone, replace it straight away:
- **Stripe:** Developers → API keys → **Roll key**. Put the new key in Vercel and redeploy.
- **Supabase:** Project Settings → API Keys → create a new secret key, put it in
  Vercel, redeploy, then delete the old key.
- **Webhook secret:** Developers → Webhooks → your endpoint → **Roll secret**,
  then update Vercel and redeploy.

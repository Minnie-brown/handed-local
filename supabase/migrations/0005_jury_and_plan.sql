-- Handed Local: juried shops and the maker plan.
--
-- Juried: a new shop starts as 'pending'. It isn't shown to buyers and can't
-- take requests until an admin (Minnie) approves it on the /admin page.
--
-- Maker plan: free for 3 months from the day a shop is approved, then
-- $19.99/month through Stripe. A shop whose free months have ended and that
-- has no paid plan is hidden again until the maker subscribes.
-- plan_status and trial_ends_at are written only by the server (Stripe
-- webhook) and by the admin review function, never by the browser.
--
-- To make yourself an admin, run once (with your own sign-in email):
--   insert into public.admins (user_id)
--   select id from auth.users where email = 'you@example.com';

alter table public.sellers
  add column review_status text not null default 'pending'
    check (review_status in ('pending', 'approved', 'rejected')),
  add column review_note text not null default '' check (char_length(review_note) <= 500),
  add column reviewed_at timestamptz,
  add column plan_status text not null default 'none'
    check (plan_status in ('none', 'trialing', 'active', 'past_due', 'canceled', 'exempt')),
  add column trial_ends_at timestamptz;

-- Shops that already exist were set up by hand, so they count as approved.
-- LULILY Designs is the founder's shop and never pays the plan.
update public.sellers set review_status = 'approved', reviewed_at = now(),
  trial_ends_at = now() + interval '90 days';
update public.sellers set plan_status = 'exempt' where slug = 'lulily-designs';

-- What a maker tells the jury. Only the maker and admins can read it.
create table public.seller_applications (
  seller_id uuid primary key references public.sellers (id) on delete cascade,
  links text not null default '' check (char_length(links) <= 400),
  process text not null default '' check (char_length(process) <= 1500),
  submitted_at timestamptz not null default now()
);
alter table public.seller_applications enable row level security;
revoke all on public.seller_applications from anon, authenticated;
grant select, insert, update (links, process) on public.seller_applications to authenticated;

-- Who can review shops. Server-only table: add rows with the SQL above.
create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated;

-- Stripe customer and subscription for each shop's plan. Server-only.
create table public.seller_billing (
  seller_id uuid primary key references public.sellers (id) on delete cascade,
  stripe_customer_id text not null unique,
  stripe_subscription_id text unique,
  updated_at timestamptz not null default now()
);
alter table public.seller_billing enable row level security;
revoke all on public.seller_billing from anon, authenticated;

grant all on public.seller_applications, public.admins, public.seller_billing to service_role;

create or replace function public.is_admin()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;
revoke execute on function public.is_admin from public;
grant execute on function public.is_admin to anon, authenticated, service_role;

-- Can buyers see this shop and send it requests?
create or replace function public.shop_is_open(p_review text, p_plan text, p_trial_ends timestamptz)
returns boolean
language sql stable
set search_path = ''
as $$
  select p_review = 'approved'
     and (p_plan in ('exempt', 'trialing', 'active', 'past_due')
          or coalesce(p_trial_ends > now(), false));
$$;
grant execute on function public.shop_is_open to anon, authenticated, service_role;

drop policy "sellers: anyone reads listed shops" on public.sellers;
create policy "sellers: anyone reads open shops" on public.sellers
  for select to anon, authenticated
  using (
    (is_listed and public.shop_is_open(review_status, plan_status, trial_ends_at))
    or owner_id = (select auth.uid())
    or (select public.is_admin())
  );

drop policy "products: anyone reads active items" on public.products;
create policy "products: anyone reads active items" on public.products
  for select to anon, authenticated
  using (
    (is_active and exists (select 1 from public.sellers s where s.id = seller_id and s.is_listed
                           and public.shop_is_open(s.review_status, s.plan_status, s.trial_ends_at)))
    or exists (select 1 from public.sellers s where s.id = seller_id and s.owner_id = (select auth.uid()))
    or (select public.is_admin())
  );

create policy "applications: maker reads own" on public.seller_applications
  for select to authenticated
  using (exists (select 1 from public.sellers s where s.id = seller_id and s.owner_id = (select auth.uid()))
         or (select public.is_admin()));
create policy "applications: maker submits" on public.seller_applications
  for insert to authenticated
  with check (exists (select 1 from public.sellers s where s.id = seller_id and s.owner_id = (select auth.uid())));
create policy "applications: maker edits" on public.seller_applications
  for update to authenticated
  using (exists (select 1 from public.sellers s where s.id = seller_id and s.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.sellers s where s.id = seller_id and s.owner_id = (select auth.uid())));

-- No requests to shops that are pending, rejected, or whose plan lapsed.
create or replace function public.requests_shop_open()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.sellers s where s.id = new.seller_id
                   and public.shop_is_open(s.review_status, s.plan_status, s.trial_ends_at)) then
    raise exception 'That shop is not taking requests right now.';
  end if;
  return new;
end;
$$;
create trigger requests_shop_open
  before insert on public.requests
  for each row execute function public.requests_shop_open();

-- Admin: approve or reject a shop. Approval starts the free months.
create or replace function public.review_shop(p_seller_id uuid, p_decision text, p_note text default '')
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only Handed Local admins can review shops.';
  end if;
  if p_decision not in ('approved', 'rejected', 'pending') then
    raise exception 'Unknown decision.';
  end if;
  update public.sellers
     set review_status = p_decision,
         review_note = left(coalesce(p_note, ''), 500),
         reviewed_at = now(),
         trial_ends_at = case when p_decision = 'approved' and trial_ends_at is null
                              then now() + interval '90 days' else trial_ends_at end
   where id = p_seller_id;
  if not found then
    raise exception 'Shop not found.';
  end if;
end;
$$;
revoke execute on function public.review_shop from public, anon;
grant execute on function public.review_shop to authenticated;

-- Admin: every shop with its application and the owner's email.
create or replace function public.admin_shops()
returns table (
  id uuid, slug text, name text, town text, bio text, categories text[], photo_url text,
  review_status text, review_note text, plan_status text, trial_ends_at timestamptz,
  created_at timestamptz, owner_email text, links text, process text, product_count bigint
)
language plpgsql stable security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only Handed Local admins can see this.';
  end if;
  return query
  select s.id, s.slug, s.name, s.town, s.bio, s.categories, s.photo_url,
         s.review_status, s.review_note, s.plan_status, s.trial_ends_at,
         s.created_at, u.email::text, coalesce(a.links, ''), coalesce(a.process, ''),
         (select count(*) from public.products p where p.seller_id = s.id)
    from public.sellers s
    left join auth.users u on u.id = s.owner_id
    left join public.seller_applications a on a.seller_id = s.id
   order by (s.review_status = 'pending') desc, s.created_at desc;
end;
$$;
revoke execute on function public.admin_shops from public, anon;
grant execute on function public.admin_shops to authenticated;

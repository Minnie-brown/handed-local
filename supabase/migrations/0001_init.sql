-- Handed Local: database tables, security rules and functions.
--
-- Run once on a new Supabase project (SQL Editor -> paste -> Run), or with
-- the Supabase CLI (`supabase db push`).
--
-- Security model in one paragraph:
--   * Anyone can browse listed shops and their active items.
--   * A shop's map pin is approximate. The exact pickup address lives in
--     seller_private and is readable only by the shop owner and by buyers
--     whose pickup request that shop has accepted.
--   * Requests are readable only by the buyer and the shop owner.
--   * Nobody writes requests directly. Buyers call create_request(), which
--     checks the rules and works out the drop-off fee on the server, and both
--     sides move a request along with update_request_status().

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

create or replace function public.miles_between(
  lat1 double precision, lng1 double precision,
  lat2 double precision, lng2 double precision
) returns double precision
language sql immutable parallel safe
set search_path = ''
as $$
  select 2 * 3958.8 * asin(sqrt(
    power(sin(radians(lat2 - lat1) / 2), 2) +
    cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2)
  ));
$$;

-- ---------------------------------------------------------------------------
-- Profiles (one per signed-up person)
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 80),
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, left(coalesce(new.raw_user_meta_data ->> 'display_name', ''), 80));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Shops
-- ---------------------------------------------------------------------------

create table public.sellers (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid unique references auth.users (id) on delete set null,
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,59}$'),
  name text not null check (char_length(name) between 1 and 80),
  town text not null default '' check (char_length(town) <= 80),
  -- Approximate location only (neighborhood level). Never the exact address.
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  color text not null default '#e5337a' check (color ~ '^#[0-9a-fA-F]{6}$'),
  categories text[] not null default '{}',
  bio text not null default '' check (char_length(bio) <= 600),
  offers_pickup boolean not null default true,
  -- Public, general description such as "Porch pickup near Hazlet station".
  pickup_area text not null default '' check (char_length(pickup_area) <= 120),
  pickup_days text[] not null default '{}',
  pickup_hours text not null default '' check (char_length(pickup_hours) <= 120),
  offers_dropoff boolean not null default false,
  dropoff_miles numeric(4, 1) not null default 5 check (dropoff_miles between 0 and 50),
  dropoff_base_cents integer not null default 200 check (dropoff_base_cents between 0 and 10000),
  dropoff_per_mile_cents integer not null default 50 check (dropoff_per_mile_cents between 0 and 1000),
  views integer not null default 0,
  is_listed boolean not null default true,
  is_sample boolean not null default false,
  created_at timestamptz not null default now()
);

create index sellers_location_idx on public.sellers (lat, lng);

-- Private shop details, shown to a buyer only after the shop accepts.
create table public.seller_private (
  seller_id uuid primary key references public.sellers (id) on delete cascade,
  pickup_address text not null default '' check (char_length(pickup_address) <= 200),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Items
-- ---------------------------------------------------------------------------

create table public.products (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.sellers (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  price_cents integer not null check (price_cents between 1 and 1000000),
  category text not null default '',
  -- Placeholder illustration until photos are added.
  art_kind text not null default 'gift',
  art_color text not null default '#e5337a' check (art_color ~ '^#[0-9a-fA-F]{6}$'),
  art_bg text not null default '#ffe1ec' check (art_bg ~ '^#[0-9a-fA-F]{6}$'),
  image_url text check (image_url is null or image_url ~ '^https://'),
  -- What shipping would roughly cost, used to show buyers what they save.
  ship_estimate_cents integer not null default 800 check (ship_estimate_cents between 0 and 100000),
  position integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create index products_seller_idx on public.products (seller_id, position);

-- ---------------------------------------------------------------------------
-- Pickup and drop-off requests
-- ---------------------------------------------------------------------------

create table public.requests (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.sellers (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete restrict,
  buyer_id uuid not null references auth.users (id) on delete cascade,
  buyer_name text not null default '' check (char_length(buyer_name) <= 80),
  buyer_town text not null default '' check (char_length(buyer_town) <= 80),
  qty integer not null check (qty between 1 and 20),
  method text not null check (method in ('pickup', 'dropoff')),
  handoff_date date not null,
  slot text not null default '' check (char_length(slot) <= 80),
  note text not null default '' check (char_length(note) <= 500),
  dropoff_address text not null default '' check (char_length(dropoff_address) <= 200),
  distance_miles numeric(6, 1),
  item_price_cents integer not null,
  fee_cents integer not null default 0,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'ready', 'completed', 'declined', 'cancelled')),
  seller_reply text not null default '' check (char_length(seller_reply) <= 500),
  buyer_seen boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index requests_seller_idx on public.requests (seller_id, created_at desc);
create index requests_buyer_idx on public.requests (buyer_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.sellers enable row level security;
alter table public.seller_private enable row level security;
alter table public.products enable row level security;
alter table public.requests enable row level security;

-- Start from nothing, then grant exactly what the app needs.
revoke all on public.profiles, public.sellers, public.seller_private,
  public.products, public.requests from anon, authenticated;

grant select on public.sellers, public.products to anon, authenticated;
grant select on public.profiles, public.seller_private, public.requests to authenticated;
grant update (display_name) on public.profiles to authenticated;
grant insert (owner_id, slug, name, town, lat, lng, color, categories, bio,
  offers_pickup, pickup_area, pickup_days, pickup_hours, offers_dropoff,
  dropoff_miles, dropoff_base_cents, dropoff_per_mile_cents, is_listed)
  on public.sellers to authenticated;
grant update (name, town, lat, lng, color, categories, bio,
  offers_pickup, pickup_area, pickup_days, pickup_hours, offers_dropoff,
  dropoff_miles, dropoff_base_cents, dropoff_per_mile_cents, is_listed)
  on public.sellers to authenticated;
grant insert, update on public.seller_private to authenticated;
grant insert (seller_id, name, price_cents, category, art_kind, art_color, art_bg,
  image_url, ship_estimate_cents, position, is_active) on public.products to authenticated;
grant update (name, price_cents, category, art_kind, art_color, art_bg,
  image_url, ship_estimate_cents, position, is_active) on public.products to authenticated;
-- No insert/update/delete on requests: use the functions below.

create policy "profiles: read own" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "profiles: update own" on public.profiles
  for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "sellers: anyone reads listed shops" on public.sellers
  for select to anon, authenticated
  using (is_listed or owner_id = (select auth.uid()));
create policy "sellers: create your own shop" on public.sellers
  for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "sellers: edit your own shop" on public.sellers
  for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

create policy "seller_private: owner reads" on public.seller_private
  for select to authenticated
  using (exists (select 1 from public.sellers s
                 where s.id = seller_id and s.owner_id = (select auth.uid())));
create policy "seller_private: accepted buyers read" on public.seller_private
  for select to authenticated
  using (exists (select 1 from public.requests r
                 where r.seller_id = seller_private.seller_id
                   and r.buyer_id = (select auth.uid())
                   and r.method = 'pickup'
                   and r.status in ('accepted', 'ready')));
create policy "seller_private: owner writes" on public.seller_private
  for insert to authenticated
  with check (exists (select 1 from public.sellers s
                      where s.id = seller_id and s.owner_id = (select auth.uid())));
create policy "seller_private: owner updates" on public.seller_private
  for update to authenticated
  using (exists (select 1 from public.sellers s
                 where s.id = seller_id and s.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.sellers s
                      where s.id = seller_id and s.owner_id = (select auth.uid())));

create policy "products: anyone reads active items" on public.products
  for select to anon, authenticated
  using (
    (is_active and exists (select 1 from public.sellers s where s.id = seller_id and s.is_listed))
    or exists (select 1 from public.sellers s where s.id = seller_id and s.owner_id = (select auth.uid()))
  );
create policy "products: owner adds" on public.products
  for insert to authenticated
  with check (exists (select 1 from public.sellers s
                      where s.id = seller_id and s.owner_id = (select auth.uid())));
create policy "products: owner edits" on public.products
  for update to authenticated
  using (exists (select 1 from public.sellers s
                 where s.id = seller_id and s.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.sellers s
                      where s.id = seller_id and s.owner_id = (select auth.uid())));

create policy "requests: buyer and shop read" on public.requests
  for select to authenticated
  using (
    buyer_id = (select auth.uid())
    or exists (select 1 from public.sellers s
               where s.id = seller_id and s.owner_id = (select auth.uid()))
  );

-- ---------------------------------------------------------------------------
-- Functions the app calls
-- ---------------------------------------------------------------------------

create or replace function public.create_request(
  p_product_id uuid,
  p_qty integer,
  p_method text,
  p_date date,
  p_slot text,
  p_note text,
  p_buyer_name text,
  p_buyer_town text,
  p_buyer_lat double precision,
  p_buyer_lng double precision,
  p_dropoff_address text
) returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_p public.products;
  v_s public.sellers;
  v_d double precision;
  v_fee integer := 0;
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'Please sign in to send a request.';
  end if;

  select * into v_p from public.products where id = p_product_id and is_active;
  if not found then
    raise exception 'That item is no longer available.';
  end if;

  select * into v_s from public.sellers where id = v_p.seller_id and is_listed;
  if not found then
    raise exception 'That shop is not taking requests right now.';
  end if;
  if v_s.owner_id = v_uid then
    raise exception 'You can''t send a request to your own shop.';
  end if;
  if v_s.owner_id is null then
    raise exception 'This is a sample shop, so it can''t take real requests yet.';
  end if;

  if p_qty is null or p_qty not between 1 and 20 then
    raise exception 'Quantity must be between 1 and 20.';
  end if;
  if p_date is null or p_date < current_date or p_date > current_date + 90 then
    raise exception 'Pick a date in the next 90 days.';
  end if;

  if p_buyer_lat is not null and p_buyer_lng is not null then
    v_d := public.miles_between(p_buyer_lat, p_buyer_lng, v_s.lat, v_s.lng);
  end if;

  if p_method = 'pickup' then
    if not v_s.offers_pickup then
      raise exception '% does not offer pickup.', v_s.name;
    end if;
    if cardinality(v_s.pickup_days) > 0
       and not (to_char(p_date, 'Dy') = any (v_s.pickup_days)) then
      raise exception '% does pickups on %.', v_s.name, array_to_string(v_s.pickup_days, ', ');
    end if;
  elsif p_method = 'dropoff' then
    if not v_s.offers_dropoff then
      raise exception '% does not offer drop-off.', v_s.name;
    end if;
    if v_d is null then
      raise exception 'Set your area so we can work out the drop-off distance.';
    end if;
    if v_d > v_s.dropoff_miles then
      raise exception '% only drops off within % miles.', v_s.name, v_s.dropoff_miles::float8;
    end if;
    if coalesce(btrim(p_dropoff_address), '') = '' then
      raise exception 'Add the address to drop it off at.';
    end if;
    -- Rounded to the nearest 50 cents, same as the app shows.
    v_fee := (round((v_s.dropoff_base_cents + v_s.dropoff_per_mile_cents * v_d) / 50.0) * 50)::integer;
  else
    raise exception 'Choose pickup or drop-off.';
  end if;

  insert into public.requests (
    seller_id, product_id, buyer_id, buyer_name, buyer_town, qty, method,
    handoff_date, slot, note, dropoff_address, distance_miles,
    item_price_cents, fee_cents
  ) values (
    v_s.id, v_p.id, v_uid,
    left(coalesce(nullif(btrim(p_buyer_name), ''), 'Neighbor'), 80),
    left(coalesce(p_buyer_town, ''), 80),
    p_qty, p_method, p_date,
    left(coalesce(p_slot, ''), 80),
    left(coalesce(p_note, ''), 500),
    case when p_method = 'dropoff' then left(btrim(p_dropoff_address), 200) else '' end,
    round(v_d::numeric, 1),
    v_p.price_cents, v_fee
  ) returning id into v_id;

  return v_id;
end;
$$;

create or replace function public.update_request_status(
  p_request_id uuid,
  p_action text,
  p_reply text default ''
) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_r public.requests;
  v_is_seller boolean;
  v_reply text := left(coalesce(btrim(p_reply), ''), 500);
begin
  if v_uid is null then
    raise exception 'Please sign in first.';
  end if;

  select * into v_r from public.requests where id = p_request_id for update;
  if not found then
    raise exception 'Request not found.';
  end if;

  v_is_seller := exists (select 1 from public.sellers
                         where id = v_r.seller_id and owner_id = v_uid);

  if p_action = 'cancel' then
    if v_r.buyer_id <> v_uid or v_r.status <> 'pending' then
      raise exception 'Only a waiting request can be cancelled by the buyer.';
    end if;
    update public.requests set status = 'cancelled', updated_at = now() where id = v_r.id;
    return;
  end if;

  if not v_is_seller then
    raise exception 'Only the shop can do that.';
  end if;

  if p_action = 'accept' and v_r.status = 'pending' then
    update public.requests
       set status = 'accepted', buyer_seen = false, updated_at = now(),
           seller_reply = coalesce(nullif(v_reply, ''), 'Accepted! See you then.')
     where id = v_r.id;
  elsif p_action = 'decline' and v_r.status = 'pending' then
    update public.requests
       set status = 'declined', buyer_seen = false, updated_at = now(),
           seller_reply = coalesce(nullif(v_reply, ''), 'Sorry, I can''t make this one work.')
     where id = v_r.id;
  elsif p_action = 'ready' and v_r.status = 'accepted' then
    update public.requests set status = 'ready', buyer_seen = false, updated_at = now()
     where id = v_r.id;
  elsif p_action = 'complete' and v_r.status in ('accepted', 'ready') then
    update public.requests set status = 'completed', updated_at = now() where id = v_r.id;
  else
    raise exception 'Can''t % a request that is %.', p_action, v_r.status;
  end if;
end;
$$;

create or replace function public.mark_my_requests_seen()
returns void
language sql security definer
set search_path = ''
as $$
  update public.requests set buyer_seen = true
   where buyer_id = auth.uid() and not buyer_seen;
$$;

create or replace function public.record_shop_view(p_seller_id uuid)
returns void
language sql security definer
set search_path = ''
as $$
  update public.sellers set views = views + 1 where id = p_seller_id and is_listed;
$$;

revoke execute on function public.create_request, public.update_request_status,
  public.mark_my_requests_seen, public.record_shop_view, public.handle_new_user
  from public, anon, authenticated;
grant execute on function public.create_request, public.update_request_status,
  public.mark_my_requests_seen to authenticated;
grant execute on function public.record_shop_view to anon, authenticated;
grant execute on function public.miles_between to anon, authenticated;

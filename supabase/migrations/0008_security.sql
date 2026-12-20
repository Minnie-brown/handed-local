-- Security tightening (run once in Supabase SQL Editor, after 0007).
--  1. Admin powers (Review shops) need 2-step sign-in: a code from an authenticator app.
--  2. Rate limits, so one account can't flood shops with requests, items or applications.
--  3. Extra size limits on a few fields that had none.
-- Safe to run more than once.

-- ---------------------------------------------------------------------------
-- 1. Admins must have finished 2-step sign-in in this session
-- ---------------------------------------------------------------------------

create or replace function public.is_admin()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins where user_id = auth.uid())
     and coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2';
$$;
revoke execute on function public.is_admin from public;
grant execute on function public.is_admin to anon, authenticated, service_role;

-- Tells the Review shops page whether to ask for the 2-step code.
-- 'no' = not an admin, 'needs_code' = admin but hasn't entered a code this session, 'yes' = ready.
create or replace function public.admin_status()
returns text
language sql stable security definer
set search_path = ''
as $$
  select case
    when not exists (select 1 from public.admins where user_id = auth.uid()) then 'no'
    when coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2' then 'yes'
    else 'needs_code'
  end;
$$;
revoke execute on function public.admin_status from public;
grant execute on function public.admin_status to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Rate limits
-- ---------------------------------------------------------------------------

create table if not exists public.rate_limits (
  bucket text not null,
  key text not null,
  window_start timestamptz not null,
  hits integer not null default 0,
  primary key (bucket, key, window_start)
);
alter table public.rate_limits enable row level security;
revoke all on public.rate_limits from anon, authenticated;
grant all on public.rate_limits to service_role;

-- Counts one try. Returns false once p_max tries were used in the current window.
create or replace function public.take_rate_limit(p_bucket text, p_key text, p_max integer, p_window_seconds integer)
returns boolean
language plpgsql volatile security definer
set search_path = ''
as $$
declare
  v_start timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  v_hits integer;
begin
  insert into public.rate_limits as r (bucket, key, window_start, hits)
  values (p_bucket, p_key, v_start, 1)
  on conflict (bucket, key, window_start) do update set hits = r.hits + 1
  returning hits into v_hits;
  -- Tidy up old windows now and then.
  if random() < 0.02 then
    delete from public.rate_limits where window_start < now() - interval '2 days';
  end if;
  return v_hits <= p_max;
end;
$$;
revoke execute on function public.take_rate_limit from public, anon, authenticated;
grant execute on function public.take_rate_limit to service_role;

-- Used by the triggers below: limits the signed-in person (the server itself is never limited).
create or replace function public.limit_signed_in_user(p_bucket text, p_max integer, p_window_seconds integer, p_message text)
returns void
language plpgsql volatile security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then return; end if;
  if not public.take_rate_limit(p_bucket, auth.uid()::text, p_max, p_window_seconds) then
    raise exception '%', p_message using errcode = 'P0001';
  end if;
end;
$$;
revoke execute on function public.limit_signed_in_user from public, anon, authenticated;

create or replace function public.rate_limit_requests()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.limit_signed_in_user('request', 15, 3600, 'You''ve sent a lot of requests in the last hour. Please wait a bit and try again.');
  return new;
end; $$;
revoke execute on function public.rate_limit_requests from public, anon, authenticated;
drop trigger if exists requests_rate_limit on public.requests;
create trigger requests_rate_limit before insert on public.requests
  for each row execute function public.rate_limit_requests();

create or replace function public.rate_limit_products()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.limit_signed_in_user('product', 60, 3600, 'You''ve added a lot of items in the last hour. Please wait a bit and try again.');
  return new;
end; $$;
revoke execute on function public.rate_limit_products from public, anon, authenticated;
drop trigger if exists products_rate_limit on public.products;
create trigger products_rate_limit before insert on public.products
  for each row execute function public.rate_limit_products();

create or replace function public.rate_limit_applications()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.limit_signed_in_user('application', 10, 86400, 'Too many changes to your application today. Please try again tomorrow.');
  return new;
end; $$;
revoke execute on function public.rate_limit_applications from public, anon, authenticated;
drop trigger if exists applications_rate_limit on public.seller_applications;
create trigger applications_rate_limit before insert or update on public.seller_applications
  for each row execute function public.rate_limit_applications();

create or replace function public.rate_limit_shops()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- Only the owner's own edits count (not the view counter or admin reviews).
  if new.owner_id is distinct from auth.uid() then return new; end if;
  perform public.limit_signed_in_user('shop_edit', 120, 3600, 'Too many shop changes in the last hour. Please wait a bit and try again.');
  return new;
end; $$;
revoke execute on function public.rate_limit_shops from public, anon, authenticated;
drop trigger if exists sellers_rate_limit on public.sellers;
create trigger sellers_rate_limit before insert or update on public.sellers
  for each row execute function public.rate_limit_shops();

-- ---------------------------------------------------------------------------
-- 3. Size limits on fields that had none (existing rows are left alone)
-- ---------------------------------------------------------------------------

alter table public.products drop constraint if exists products_category_len;
alter table public.products add constraint products_category_len check (char_length(category) <= 60) not valid;
alter table public.products drop constraint if exists products_art_kind_len;
alter table public.products add constraint products_art_kind_len check (char_length(art_kind) <= 30) not valid;
alter table public.sellers drop constraint if exists sellers_categories_len;
alter table public.sellers add constraint sellers_categories_len
  check (coalesce(array_length(categories, 1), 0) <= 12 and char_length(array_to_string(categories, ',')) <= 400) not valid;
alter table public.sellers drop constraint if exists sellers_pickup_days_len;
alter table public.sellers add constraint sellers_pickup_days_len
  check (coalesce(array_length(pickup_days, 1), 0) <= 7 and char_length(array_to_string(pickup_days, ',')) <= 70) not valid;

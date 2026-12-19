-- Handed Local: pay up front, and a hand-off photo proves delivery.
--
-- * The buyer's card is now charged right away when they send a request
--   (no more holds), so there's no 6-day limit on the date any more.
-- * If the maker declines or the buyer cancels, the payment is refunded
--   (payment_status 'refunded').
-- * When the maker hands an order over (pickup or drop-off), they take a
--   photo. The order can only be finished with that photo.
-- * Photos are private: stored in the "handoffs" bucket under the request's
--   id, readable only by that request's maker and buyer (short-lived links).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('handoffs', 'handoffs', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

alter table public.requests
  add column handoff_photo_path text,
  add column handoff_at timestamptz;
-- Written only by the server (the secret key), after it checks the photo exists.

-- Which request a hand-off file belongs to: handoffs/<request id>/<file>.
create or replace function public.handoff_request_role(object_name text)
returns text
language sql stable security definer
set search_path = ''
as $$
  select case
           when s.owner_id = auth.uid() then 'seller'
           when r.buyer_id = auth.uid() then 'buyer'
         end
    from public.requests r
    join public.sellers s on s.id = r.seller_id
   where r.id::text = split_part(object_name, '/', 1);
$$;
revoke execute on function public.handoff_request_role from public, anon;
grant execute on function public.handoff_request_role to authenticated;

-- The maker uploads only while the order is accepted or ready.
create or replace function public.can_upload_handoff(object_name text)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.requests r
      join public.sellers s on s.id = r.seller_id
     where r.id::text = split_part(object_name, '/', 1)
       and s.owner_id = auth.uid()
       and r.status in ('accepted', 'ready')
  );
$$;
revoke execute on function public.can_upload_handoff from public, anon;
grant execute on function public.can_upload_handoff to authenticated;

create policy "handoffs: maker uploads for their order" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'handoffs' and public.can_upload_handoff(name));
create policy "handoffs: maker and buyer view" on storage.objects
  for select to authenticated
  using (bucket_id = 'handoffs' and public.handoff_request_role(name) is not null);

alter table public.requests drop constraint if exists requests_payment_status_check;
alter table public.requests add constraint requests_payment_status_check
  check (payment_status in ('none', 'awaiting', 'authorized', 'captured', 'canceled', 'refunded'));

-- Charged up front now, so card requests can be for any date in the next 90 days.
create or replace function public.requests_before_insert()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.sellers where id = new.seller_id and accepts_cards) then
    new.payment_status := 'awaiting';
  else
    new.payment_status := 'none';
  end if;
  new.payment_intent_id := null;
  new.platform_fee_cents := 0;
  return new;
end;
$$;

-- A maker can accept once the buyer has paid, and finish an order only with its photo.
create or replace function public.requests_before_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    if new.status = 'accepted' and new.payment_status not in ('none', 'authorized', 'captured') then
      raise exception 'The buyer''s payment hasn''t gone through yet.';
    end if;
    if new.status = 'completed' and new.payment_status not in ('none', 'captured', 'canceled') then
      raise exception 'Use the Handed over button so the payment is collected.';
    end if;
    if new.status = 'completed' and new.handoff_photo_path is null then
      raise exception 'Take a hand-off photo to finish this order.';
    end if;
  end if;
  return new;
end;
$$;

-- Handed Local: card payments with Stripe Connect.
--
-- How money moves:
--   * A maker connects a Stripe account from the Seller hub. Until they do,
--     buyers pay at hand-off, exactly as before.
--   * For makers who take cards, a request starts as payment_status
--     'awaiting'. The buyer's card is authorized (held, not charged) and the
--     request becomes 'authorized'. Only then does the maker see it.
--   * Declined or cancelled: the hold is released.
--   * Handed over: the hold is captured. The maker gets the total minus the
--     platform fee; the platform pays Stripe's processing fee out of its cut.
--
-- Card holds last about 7 days, so card requests must be for a date within
-- the next 6 days.
--
-- All Stripe calls happen on the server (src/app/api). Payment columns are
-- written only by the server's secret key, never by the browser.

alter table public.sellers
  add column accepts_cards boolean not null default false;

-- Which Stripe account belongs to which shop. Server-only: no grants to the
-- browser roles, so only the secret key can read or write it.
create table public.seller_stripe (
  seller_id uuid primary key references public.sellers (id) on delete cascade,
  stripe_account_id text not null unique,
  transfers_active boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.seller_stripe enable row level security;
revoke all on public.seller_stripe from anon, authenticated;

alter table public.requests
  add column payment_status text not null default 'none'
    check (payment_status in ('none', 'awaiting', 'authorized', 'captured', 'canceled')),
  add column payment_intent_id text unique,
  add column platform_fee_cents integer not null default 0;

-- Decide at insert time whether this request is paid by card.
create or replace function public.requests_before_insert()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.sellers where id = new.seller_id and accepts_cards) then
    new.payment_status := 'awaiting';
    if new.handoff_date > current_date + 6 then
      raise exception 'Card payments can be held for up to 6 days. Pick a date within the next 6 days.';
    end if;
  else
    new.payment_status := 'none';
  end if;
  new.payment_intent_id := null;
  new.platform_fee_cents := 0;
  return new;
end;
$$;

create trigger requests_before_insert
  before insert on public.requests
  for each row execute function public.requests_before_insert();

-- Keep status changes in step with the money.
create or replace function public.requests_before_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    if new.status = 'accepted' and new.payment_status not in ('none', 'authorized') then
      raise exception 'The buyer''s payment hasn''t gone through yet.';
    end if;
    if new.status = 'completed' and new.payment_status not in ('none', 'captured', 'canceled') then
      raise exception 'Use the Handed over button so the payment is collected.';
    end if;
  end if;
  return new;
end;
$$;

create trigger requests_before_update
  before update on public.requests
  for each row execute function public.requests_before_update();

-- Makers only see a card request once the buyer's card is held.
drop policy "requests: buyer and shop read" on public.requests;
create policy "requests: buyer and shop read" on public.requests
  for select to authenticated
  using (
    buyer_id = (select auth.uid())
    or (
      payment_status <> 'awaiting'
      and exists (select 1 from public.sellers s
                  where s.id = seller_id and s.owner_id = (select auth.uid()))
    )
  );

revoke execute on function public.requests_before_insert, public.requests_before_update
  from public, anon, authenticated;

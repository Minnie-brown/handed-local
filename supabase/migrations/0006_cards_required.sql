-- Handed Local: every order is paid by card in the app.
--
-- A shop appears to buyers and can take requests only once its maker has
-- finished "Set up payouts with Stripe" (sellers.accepts_cards, which only the
-- server sets after checking Stripe). There is no pay-at-hand-off option.

drop policy "sellers: anyone reads open shops" on public.sellers;
create policy "sellers: anyone reads open shops" on public.sellers
  for select to anon, authenticated
  using (
    (is_listed and accepts_cards and public.shop_is_open(review_status, plan_status, trial_ends_at))
    or owner_id = (select auth.uid())
    or (select public.is_admin())
  );

drop policy "products: anyone reads active items" on public.products;
create policy "products: anyone reads active items" on public.products
  for select to anon, authenticated
  using (
    (is_active and exists (select 1 from public.sellers s where s.id = seller_id and s.is_listed and s.accepts_cards
                           and public.shop_is_open(s.review_status, s.plan_status, s.trial_ends_at)))
    or exists (select 1 from public.sellers s where s.id = seller_id and s.owner_id = (select auth.uid()))
    or (select public.is_admin())
  );

create or replace function public.requests_shop_open()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.sellers s where s.id = new.seller_id and s.accepts_cards
                   and public.shop_is_open(s.review_status, s.plan_status, s.trial_ends_at)) then
    raise exception 'That shop is not taking requests right now.';
  end if;
  return new;
end;
$$;

-- The admin list also shows whether payouts are set up.
drop function public.admin_shops();
create function public.admin_shops()
returns table (
  id uuid, slug text, name text, town text, bio text, categories text[], photo_url text,
  review_status text, review_note text, plan_status text, trial_ends_at timestamptz,
  created_at timestamptz, owner_email text, links text, process text, product_count bigint,
  accepts_cards boolean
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
         (select count(*) from public.products p where p.seller_id = s.id),
         s.accepts_cards
    from public.sellers s
    left join auth.users u on u.id = s.owner_id
    left join public.seller_applications a on a.seller_id = s.id
   order by (s.review_status = 'pending') desc, s.created_at desc;
end;
$$;
revoke execute on function public.admin_shops from public, anon;
grant execute on function public.admin_shops to authenticated;

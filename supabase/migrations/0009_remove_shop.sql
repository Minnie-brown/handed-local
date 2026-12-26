-- Lets a Handed Local admin remove a shop completely (run once in Supabase SQL Editor, after 0008).
-- Deletes the shop, its items, its application, its order history and its private details.
-- Refuses while the shop has orders still in progress, so no buyer is left with a paid order.
-- The website then deletes the shop's photos and cancels its Maker plan in Stripe.
-- Safe to run more than once.

create or replace function public.admin_remove_shop(p_seller_id uuid)
returns table (request_ids uuid[], stripe_subscription_id text, stripe_customer_id text)
language plpgsql volatile security definer
set search_path = ''
as $$
declare
  v_open integer;
  v_ids uuid[];
  v_sub text;
  v_cus text;
begin
  if not public.is_admin() then
    raise exception 'Only Handed Local admins can remove shops.';
  end if;
  if not exists (select 1 from public.sellers where id = p_seller_id) then
    raise exception 'Shop not found. It may already be removed.';
  end if;

  select count(*) into v_open from public.requests
   where seller_id = p_seller_id and status in ('pending', 'accepted', 'ready');
  if v_open > 0 then
    raise exception 'This shop has % order(s) still in progress. Decline or finish them first (the buyer is refunded when declined), then remove the shop.', v_open;
  end if;

  select coalesce(array_agg(id), '{}') into v_ids from public.requests where seller_id = p_seller_id;
  select b.stripe_subscription_id, b.stripe_customer_id into v_sub, v_cus
    from public.seller_billing b where b.seller_id = p_seller_id;

  -- Orders first (they point at the shop's items), then the shop; everything else follows it.
  delete from public.requests where seller_id = p_seller_id;
  delete from public.sellers where id = p_seller_id;

  return query select v_ids, v_sub, v_cus;
end;
$$;
revoke execute on function public.admin_remove_shop from public, anon;
grant execute on function public.admin_remove_shop to authenticated;

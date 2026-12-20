-- Rate limits and extra field limits (run after 10-40).
\echo '--- rate limits'
set role anon;
select take_rate_limit('x','y',1,60); -- expect permission denied
reset role;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select take_rate_limit('x','y',1,60); -- expect permission denied
select count(*) as bob_sees_rate_limits_expect_0_or_denied from rate_limits; -- expect permission denied
select admin_status() as bob_expect_no;
reset role;
select take_rate_limit('t','k',2,60) as first_t, take_rate_limit('t','k',2,60) as second_t, take_rate_limit('t','k',2,60) as third_expect_f;
\echo '--- alice adds items until the hourly limit'
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
insert into products (seller_id, name, price_cents, category) values ((select id from sellers where owner_id = auth.uid()), 'Long', 100, repeat('x', 61)); -- expect check violation
do $$
declare n int := 0; sid uuid;
begin
  select id into sid from public.sellers where owner_id = auth.uid();
  loop
    begin
      insert into public.products (seller_id, name, price_cents) values (sid, 'Bulk ' || n, 100);
      n := n + 1;
      exit when n > 100;
    exception when others then
      raise notice 'stopped after % new items: %', n, sqlerrm;
      exit;
    end;
  end loop;
end $$;
reset role;
\echo '--- server (no signed-in user) is never limited'
reset request.jwt.claim.sub;
insert into products (seller_id, name, price_cents) select id, 'Server item', 100 from sellers where slug='alice-shop';
select count(*) as server_item_expect_1 from products where name = 'Server item';
update sellers set categories = array_fill('x'::text, array[13]) where slug='alice-shop'; -- expect check violation

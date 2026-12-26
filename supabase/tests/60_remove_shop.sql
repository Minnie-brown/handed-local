-- Admin removes a shop (run after 10-50).
\echo '--- remove shop'
insert into sellers (slug, name, town, lat, lng, owner_id) values ('doomed-shop','Doomed Shop','Hazlet',40.42,-74.17,'00000000-0000-0000-0000-00000000000b');
select id as doomed from sellers where slug='doomed-shop' \gset
insert into products (seller_id, name, price_cents) values (:'doomed', 'Doomed item', 500);
insert into seller_private (seller_id, pickup_address) values (:'doomed', '1 Main St');
insert into seller_applications (seller_id, links, process) values (:'doomed', 'x', 'y');
set session_replication_role = replica; -- skip the shop-open check for this test order
insert into requests (seller_id, product_id, buyer_id, qty, method, handoff_date, item_price_cents, status)
  select :'doomed', id, '00000000-0000-0000-0000-00000000000a', 1, 'pickup', current_date, 500, 'pending' from products where name='Doomed item';
set session_replication_role = origin;
insert into admins (user_id) values ('00000000-0000-0000-0000-00000000000c') on conflict do nothing;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select admin_remove_shop(:'doomed'); -- expect only admins (owner, not admin)
reset role;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
select admin_remove_shop(:'doomed'); -- expect only admins (admin without 2-step code)
set request.jwt.claims = '{"aal":"aal2"}';
select admin_remove_shop(:'doomed'); -- expect 1 order still in progress
reset role; reset request.jwt.claims;
update requests set status = 'declined' where seller_id = :'doomed';
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c'; set request.jwt.claims = '{"aal":"aal2"}';
select cardinality(request_ids) as removed_orders_expect_1 from admin_remove_shop(:'doomed');
select admin_remove_shop(:'doomed'); -- expect shop not found
reset role; reset request.jwt.claims; reset request.jwt.claim.sub;
select (select count(*) from sellers where slug='doomed-shop') + (select count(*) from products where name='Doomed item')
     + (select count(*) from seller_private where seller_id=:'doomed') + (select count(*) from seller_applications where seller_id=:'doomed')
     + (select count(*) from requests where seller_id=:'doomed') as leftovers_expect_0;
select count(*) > 0 as other_shops_untouched from sellers;

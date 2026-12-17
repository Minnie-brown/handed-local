-- Security rule checks. Run with scripts/test-db.sh against a throwaway local Postgres.
-- Lines marked "expect" should print an error; that error is the rule working.
\set ON_ERROR_STOP 0
insert into sellers (slug, name, town, lat, lng, is_sample) values ('sample-shop','Sample Shop','Keansburg',40.4418,-74.1301,true);
insert into products (seller_id, name, price_cents) select id, 'Candle', 2200 from sellers where slug='sample-shop';
insert into auth.users (id, email, raw_user_meta_data) values
 ('00000000-0000-0000-0000-00000000000a','alice@x','{"display_name":"Alice"}'),
 ('00000000-0000-0000-0000-00000000000b','bob@x','{"display_name":"Bob B."}'),
 ('00000000-0000-0000-0000-00000000000c','carol@x','{}');
select id, display_name from profiles order by id;

\echo '--- anon'
set role anon;
select count(*) as anon_sellers_expect_2 from sellers;
select count(*) as anon_products from products;
select * from requests;          -- expect permission denied
select * from seller_private;    -- expect permission denied
reset role;

\echo '--- alice creates shop'
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
insert into sellers (owner_id, slug, name, town, lat, lng, offers_pickup, pickup_days, offers_dropoff, dropoff_miles)
  values ('00000000-0000-0000-0000-00000000000b','evil','Evil','X',40.42,-74.17,true,'{}',false,5); -- expect RLS violation
insert into sellers (owner_id, slug, name, town, lat, lng, offers_pickup, pickup_days, pickup_hours, offers_dropoff, dropoff_miles)
  values ('00000000-0000-0000-0000-00000000000a','alice-shop','Alice Shop','Hazlet',40.4223,-74.1696,true,array['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],'Any day',true,5);
insert into products (seller_id, name, price_cents) select id, 'Mug', 2500 from sellers where slug='alice-shop';
insert into seller_private (seller_id, pickup_address) select id, '1 Secret Ln' from sellers where slug='alice-shop';
update sellers set views = 9999 where slug='alice-shop'; -- expect permission denied
update sellers set name='Lulily hacked' where slug='lulily-designs'; -- 0 rows
reset role;

\echo '--- bob requests'
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select create_request((select p.id from products p join sellers s on s.id=p.seller_id where s.slug='sample-shop' limit 1),1,'pickup',current_date+3,'','','Bob','Hazlet',40.42,-74.17,''); -- sample shop error
select create_request((select p.id from products p join sellers s on s.id=p.seller_id where s.slug='alice-shop'),1,'dropoff',current_date+1,'Evening','','Bob','Far',40.0,-74.5,'9 Far Rd'); -- too far
select create_request((select p.id from products p join sellers s on s.id=p.seller_id where s.slug='alice-shop'),1,'dropoff',current_date+1,'Evening','','Bob','Keyport',40.4332,-74.1998,''); -- needs address
select create_request((select p.id from products p join sellers s on s.id=p.seller_id where s.slug='alice-shop'),2,'dropoff',current_date+1,'Evening','hi','Bob','Keyport',40.4332,-74.1998,'8 Front St') is not null as dropoff_ok;
select create_request((select p.id from products p join sellers s on s.id=p.seller_id where s.slug='alice-shop'),1,'pickup',current_date+2,'Any day','','Bob','Hazlet',40.4223,-74.1696,'') is not null as pickup_ok;
select method, qty, item_price_cents, fee_cents, distance_miles, status from requests order by method;
select * from seller_private; -- expect 0 rows (not yet accepted)
insert into requests (seller_id, product_id, buyer_id, qty, method, handoff_date, item_price_cents) values (gen_random_uuid(), gen_random_uuid(), auth.uid(), 1, 'pickup', current_date, 1); -- denied
select update_request_status((select id from requests where method='pickup'),'accept','');  -- only shop
reset role;

\echo '--- carol (stranger)'
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
select count(*) as carol_sees_requests from requests;
select update_request_status((select id from requests where method='pickup'),'cancel',''); -- not found (cannot see) or not allowed
reset role;

\echo '--- alice accepts pickup'
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select count(*) as alice_sees_requests from requests;
select update_request_status((select id from requests where method='pickup'),'accept','See you!');
select update_request_status((select id from requests where method='pickup'),'complete',''); -- accepted->completed allowed
select update_request_status((select id from requests where method='dropoff'),'ready',''); -- pending->ready not allowed
reset role;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select update_request_status((select id from requests where method='dropoff'),'accept','');
reset role;

\echo '--- bob after accept'
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select method, status, seller_reply, buyer_seen from requests order by method;
select pickup_address from seller_private; -- completed pickup -> 0 rows; 
select update_request_status((select id from requests where method='dropoff'),'cancel',''); -- not pending
select mark_my_requests_seen();
select method, buyer_seen from requests order by method;
reset role;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select create_request((select p.id from products p join sellers s on s.id=p.seller_id where s.slug='alice-shop'),1,'pickup',current_date+2,'Any day','','Bob','Hazlet',40.4223,-74.1696,'') is not null as pickup2;
reset role;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select update_request_status((select id from requests where method='pickup' and status='pending'),'accept','');
reset role;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select pickup_address as bob_sees from seller_private;
reset role;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
select pickup_address as carol_sees from seller_private;
select update_request_status((select id from requests limit 1),'accept','');

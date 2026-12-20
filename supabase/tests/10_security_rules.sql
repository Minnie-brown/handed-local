-- Security rule checks. Run with scripts/test-db.sh against a throwaway local Postgres.
-- Lines marked "expect" should print an error; that error is the rule working.
\set ON_ERROR_STOP 0
insert into sellers (slug, name, town, lat, lng, is_sample, review_status, trial_ends_at, accepts_cards) values ('sample-shop','Sample Shop','Keansburg',40.4418,-74.1301,true,'approved',now()+interval '30 days',true);
insert into products (seller_id, name, price_cents) select id, 'Candle', 2200 from sellers where slug='sample-shop';
\echo '--- cards required: LULILY is hidden until its payouts are set up'
set role anon;
select count(*) as anon_sees_lulily_without_payouts_expect_0 from sellers where slug='lulily-designs';
reset role;
update sellers set accepts_cards = true where slug='lulily-designs'; -- server: Stripe payouts active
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

\echo '--- jury: a new shop is pending and hidden'
select review_status as alice_review_expect_pending, plan_status, trial_ends_at is null as no_trial_yet from sellers where slug='alice-shop';
select id as alice_mug from products where name='Mug' \gset
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
update sellers set review_status='approved' where slug='alice-shop'; -- expect permission denied
update sellers set plan_status='exempt' where slug='alice-shop'; -- expect permission denied
select review_shop((select id from sellers where slug='alice-shop'),'approved',''); -- expect only admins
insert into seller_applications (seller_id, links, process) select id, 'instagram.com/alice', 'I throw mugs' from sellers where slug='alice-shop';
select count(*) as alice_sees_own_application_expect_1 from seller_applications;
select * from admin_shops(); -- expect only admins
reset role;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select count(*) as bob_sees_pending_shop_expect_0 from sellers where slug='alice-shop';
select count(*) as bob_sees_pending_items_expect_0 from products where name='Mug';
select count(*) as bob_sees_application_expect_0 from seller_applications;
select create_request(:'alice_mug',1,'pickup',current_date+2,'Any day','','Bob','Hazlet',40.4223,-74.1696,''); -- expect not taking requests
reset role;
insert into admins (user_id) values ('00000000-0000-0000-0000-00000000000c'); -- carol is an admin
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
select is_admin() as carol_admin_without_code_expect_f, admin_status() as expect_needs_code;
select review_shop((select id from sellers where slug='alice-shop'),'approved','x'); -- expect only admins (no 2-step code yet)
set request.jwt.claims = '{"aal":"aal2"}';
select is_admin() as carol_is_admin, admin_status() as expect_yes;
select name, review_status, owner_email, links, product_count from admin_shops() where slug='alice-shop';
select review_shop((select id from sellers where slug='alice-shop'),'approved','Welcome!');
reset role; reset request.jwt.claims;
select review_status, plan_status, trial_ends_at between now() + interval '89 days' and now() + interval '91 days' as trial_90_days from sellers where slug='alice-shop';
\echo '--- cards required: approved but no payouts yet stays hidden'
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select count(*) as bob_sees_no_payouts_shop_expect_0 from sellers where slug='alice-shop';
select create_request(:'alice_mug',1,'pickup',current_date+2,'Any day','','Bob','Hazlet',40.4223,-74.1696,''); -- expect not taking requests
reset role;
update sellers set accepts_cards = true where slug='alice-shop'; -- server: Stripe payouts active
delete from admins;
\echo '--- lapsed plan hides the shop'
update sellers set trial_ends_at = now() - interval '1 day' where slug='sample-shop';
set role anon;
select count(*) as anon_sees_lapsed_shop_expect_0 from sellers where slug='sample-shop';
reset role;
update sellers set trial_ends_at = now() + interval '30 days' where slug='sample-shop';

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
select count(*) as all_card_requests_expect_2 from requests where payment_status = 'awaiting';
update requests set payment_status = 'authorized', payment_intent_id = 'pi_' || id where payment_status = 'awaiting'; -- server: cards held

\echo '--- carol (stranger)'
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
select count(*) as carol_sees_requests from requests;
select update_request_status((select id from requests where method='pickup'),'cancel',''); -- not found (cannot see) or not allowed
reset role;

\echo '--- alice accepts pickup'
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select count(*) as alice_sees_requests from requests;
select update_request_status((select id from requests where method='pickup'),'accept','See you!');
reset role;
update requests set payment_status = 'captured' where method = 'pickup'; -- server: Handed over charges the card
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select update_request_status((select id from requests where method='pickup'),'complete',''); -- expect "Take a hand-off photo"
reset role;
update requests set handoff_photo_path = id || '/photo.jpg', handoff_at = now() where method = 'pickup'; -- server: photo checked
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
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
update requests set payment_status = 'authorized', payment_intent_id = 'pi_' || id where payment_status = 'awaiting';
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select update_request_status((select id from requests where method='pickup' and status='pending'),'accept','');
reset role;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select pickup_address as bob_sees from seller_private;
reset role;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
select pickup_address as carol_sees from seller_private;
select update_request_status((select id from requests limit 1),'accept','');

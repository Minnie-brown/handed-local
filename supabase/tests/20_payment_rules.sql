-- Payment rule checks (run after 10_security_rules.sql). "postgres" stands in for the server's secret key.
\echo '--- payments: alice takes cards'
update sellers set accepts_cards = true where slug = 'alice-shop';
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select create_request((select p.id from products p join sellers s on s.id=p.seller_id where s.slug='alice-shop'),1,'pickup',current_date+10,'Any day','later','Bob','Hazlet',40.4223,-74.1696,'') is not null as far_date_ok_now_paid_up_front;
select create_request((select p.id from products p join sellers s on s.id=p.seller_id where s.slug='alice-shop'),1,'pickup',current_date+3,'Any day','card','Bob','Hazlet',40.4223,-74.1696,'') is not null as card_request_ok;
select payment_status as bob_sees_awaiting from requests where note = 'card';
update requests set payment_status = 'captured' where note = 'card'; -- expect permission denied
reset role;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select count(*) as alice_sees_awaiting_expect_0 from requests where note = 'card';
reset role;
-- server marks the card as held
update requests set payment_status = 'authorized', payment_intent_id = 'pi_test' where note = 'card';
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select count(*) as alice_sees_authorized_expect_1 from requests where note = 'card';
select update_request_status((select id from requests where note='card'),'accept','');
select update_request_status((select id from requests where note='card'),'complete',''); -- expect "Use the Handed over button"
reset role;
update requests set payment_status = 'captured', handoff_photo_path = id || '/photo.jpg' where note = 'card';
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select update_request_status((select id from requests where note='card'),'complete','');
select status, payment_status from requests where note = 'card';
select * from seller_stripe; -- expect permission denied
reset role;
\echo '--- paid up front: accept after charge, refund state'
update requests set payment_status = 'captured', payment_intent_id = 'pi_later' where note = 'later'; -- server: charged
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select update_request_status((select id from requests where note='later'),'decline','Sorry');
reset role;
update requests set payment_status = 'refunded' where note = 'later'; -- server: refunded
select status, payment_status as later_expect_declined_refunded from requests where note = 'later';

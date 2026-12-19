-- Hand-off photo checks (run after 10, 20 and 30).
\echo '--- hand-off photos'
select id as open_req from requests where method = 'pickup' and status = 'accepted' limit 1 \gset
select id as done_req from requests where status = 'completed' limit 1 \gset
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
insert into storage.objects (bucket_id, name) values ('handoffs', :'open_req' || '/buyer.jpg'); -- expect RLS violation (buyer)
reset role;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
insert into storage.objects (bucket_id, name) values ('handoffs', :'open_req' || '/stranger.jpg'); -- expect RLS violation (stranger)
reset role;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
insert into storage.objects (bucket_id, name) values ('handoffs', :'open_req' || '/handoff.jpg');
insert into storage.objects (bucket_id, name) values ('handoffs', :'done_req' || '/late.jpg'); -- expect RLS violation (order finished)
select count(*) as seller_sees_handoff_expect_1 from storage.objects where bucket_id = 'handoffs';
update requests set handoff_photo_path = 'x' where id = :'open_req'; -- expect permission denied
reset role;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select count(*) as buyer_sees_handoff_expect_1 from storage.objects where bucket_id = 'handoffs';
reset role;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
select count(*) as stranger_sees_handoff_expect_0 from storage.objects where bucket_id = 'handoffs';
reset role;

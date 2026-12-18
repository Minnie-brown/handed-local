-- Photo rule checks (run after 10 and 20).
\echo '--- photos'
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
insert into storage.objects (bucket_id, name) select 'photos', id::text || '/mug.jpg' from sellers where slug = 'alice-shop';
insert into storage.objects (bucket_id, name) select 'photos', id::text || '/x.jpg' from sellers where slug = 'lulily-designs'; -- expect RLS violation
update products set image_url = 'https://abc.supabase.co/storage/v1/object/public/photos/x/mug.jpg' where name = 'Mug';
update products set image_url = 'https://evil.example.com/track.gif' where name = 'Mug'; -- expect check violation
update sellers set photo_url = 'https://abc.supabase.co/storage/v1/object/public/photos/x/shop.jpg' where slug = 'alice-shop';
select image_url is not null as item_photo_ok from products where name = 'Mug';
reset role;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
delete from storage.objects; -- bob can't delete alice's photo
update sellers set photo_url = null where slug = 'alice-shop'; -- 0 rows for bob
reset role;
select count(*) as photos_stored_expect_1 from storage.objects;
select photo_url is not null as shop_photo_kept from sellers where slug = 'alice-shop';

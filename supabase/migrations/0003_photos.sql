-- Handed Local: makers upload their own photos (items and a shop photo).
--
-- Photos live in a public Supabase Storage bucket called "photos", in a
-- folder named after the shop's id: photos/<seller id>/<file>.
-- Anyone can view them. Only a shop's owner can add, replace or delete files
-- in that shop's folder. Files are limited to 5 MB and JPEG, PNG or WebP
-- (the app shrinks photos to about 1600 px before uploading).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- True when the signed-in user owns the shop whose id is the file's first folder.
create or replace function public.owns_photo_folder(object_name text)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.sellers s
     where s.owner_id = auth.uid()
       and s.id::text = split_part(object_name, '/', 1)
  );
$$;
revoke execute on function public.owns_photo_folder from public, anon;
grant execute on function public.owns_photo_folder to authenticated;

create policy "photos: owners upload to their shop folder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'photos' and public.owns_photo_folder(name));
create policy "photos: owners replace their files" on storage.objects
  for update to authenticated
  using (bucket_id = 'photos' and public.owns_photo_folder(name))
  with check (bucket_id = 'photos' and public.owns_photo_folder(name));
create policy "photos: owners delete their files" on storage.objects
  for delete to authenticated
  using (bucket_id = 'photos' and public.owns_photo_folder(name));
-- Reading needs no policy: the bucket is public.

-- Shop photo, shown on the map list and the shop page.
alter table public.sellers
  add column photo_url text;
grant update (photo_url) on public.sellers to authenticated;

-- Only photos stored in this project's "photos" bucket, so a listing can't
-- point buyers' browsers at some other website.
alter table public.sellers
  add constraint sellers_photo_url_check
  check (photo_url is null or photo_url ~ '^https://[^/]+/storage/v1/object/public/photos/');
alter table public.products
  drop constraint if exists products_image_url_check;
alter table public.products
  add constraint products_image_url_check
  check (image_url is null or image_url ~ '^https://[^/]+/storage/v1/object/public/photos/');

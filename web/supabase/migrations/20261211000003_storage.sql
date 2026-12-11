-- Storage bucket for club logos: public read, admin write (spec Part 11.3).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('club-logos', 'club-logos', true, 524288, array['image/png','image/svg+xml','image/jpeg'])
on conflict (id) do update set public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "club-logos public read" on storage.objects;
create policy "club-logos public read" on storage.objects for select to anon, authenticated
  using (bucket_id = 'club-logos');

drop policy if exists "club-logos admin write" on storage.objects;
create policy "club-logos admin write" on storage.objects for all to authenticated
  using (bucket_id = 'club-logos' and public.is_admin())
  with check (bucket_id = 'club-logos' and public.is_admin());

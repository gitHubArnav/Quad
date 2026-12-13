-- Keep unfinished application content private to the applicant.
-- Officers can read/review submitted applications only; administrators retain
-- platform-wide access for support and moderation.

-- Some existing Supabase projects were provisioned before the base auth/RLS
-- migration ran. Define the role check here as well so this focused migration
-- can be applied independently and without policy recursion.
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;
grant execute on function public.is_admin() to anon, authenticated;

drop policy if exists "club officers read applicants profiles" on public.profiles;
create policy "club officers read applicants profiles" on public.profiles
  for select to authenticated using (
    exists (
      select 1
      from public.club_applications a
      join public.club_admins ca on ca.club_id = a.club_id
      where a.user_id = profiles.id
        and a.status = 'submitted'
        and ca.user_id = auth.uid()
    )
    or public.is_admin()
  );

drop policy if exists "club officers read applications" on public.club_applications;
create policy "club officers read applications" on public.club_applications
  for select to authenticated using (
    (status = 'submitted' and exists (
      select 1 from public.club_admins ca
      where ca.club_id = club_applications.club_id and ca.user_id = auth.uid()
    ))
    or public.is_admin()
  );

drop policy if exists "club officers review applications" on public.club_applications;
create policy "club officers review applications" on public.club_applications
  for update to authenticated
  using (
    (status = 'submitted' and exists (
      select 1 from public.club_admins ca
      where ca.club_id = club_applications.club_id and ca.user_id = auth.uid()
    ))
    or public.is_admin()
  )
  with check (
    (status = 'submitted' and exists (
      select 1 from public.club_admins ca
      where ca.club_id = club_applications.club_id and ca.user_id = auth.uid()
    ))
    or public.is_admin()
  );

drop policy if exists "club officers read application answers" on public.club_application_answers;
create policy "club officers read application answers" on public.club_application_answers
  for select to authenticated using (
    exists (
      select 1
      from public.club_applications a
      join public.club_admins ca on ca.club_id = a.club_id
      where a.id = club_application_answers.application_id
        and a.status = 'submitted'
        and ca.user_id = auth.uid()
    )
    or public.is_admin()
  );

drop policy if exists "club officers read resume metadata" on public.club_application_files;
create policy "club officers read resume metadata" on public.club_application_files
  for select to authenticated using (
    exists (
      select 1
      from public.club_applications a
      join public.club_admins ca on ca.club_id = a.club_id
      where a.id = club_application_files.application_id
        and a.status = 'submitted'
        and ca.user_id = auth.uid()
    )
    or public.is_admin()
  );

drop policy if exists "applicants and assigned clubs read resumes" on storage.objects;
create policy "applicants and assigned clubs read resumes" on storage.objects
  for select to authenticated using (
    bucket_id = 'application-resumes' and (
      split_part(name, '/', 1) = auth.uid()::text
      or exists (
        select 1
        from public.club_application_files f
        join public.club_applications a on a.id = f.application_id
        join public.club_admins ca on ca.club_id = a.club_id
        where f.storage_path = storage.objects.name
          and a.status = 'submitted'
          and ca.user_id = auth.uid()
      )
      or public.is_admin()
    )
  );

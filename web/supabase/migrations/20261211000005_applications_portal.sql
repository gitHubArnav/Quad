-- Student applications, officer-only review, and private resume storage.
-- These application tables already exist in the connected Supabase project;
-- this migration adds access rules and starter prompts without replacing data.

alter table public.club_admins enable row level security;
alter table public.club_applications enable row level security;
alter table public.club_application_prompts enable row level security;
alter table public.club_application_answers enable row level security;
alter table public.club_application_files enable row level security;

drop policy if exists "club officers read applicants profiles" on public.profiles;
create policy "club officers read applicants profiles" on public.profiles
  for select to authenticated using (exists (
    select 1 from public.club_applications a
    join public.club_admins ca on ca.club_id = a.club_id
    where a.user_id = profiles.id and ca.user_id = auth.uid()
  ) or public.is_admin());

drop policy if exists "club admins read own assignments" on public.club_admins;
create policy "club admins read own assignments" on public.club_admins
  for select to authenticated using (user_id = auth.uid() or exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'
  ));
drop policy if exists "platform admins manage club assignments" on public.club_admins;
create policy "platform admins manage club assignments" on public.club_admins
  for all to authenticated using (exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'
  )) with check (exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'
  ));

drop policy if exists "application prompts are readable" on public.club_application_prompts;
create policy "application prompts are readable" on public.club_application_prompts
  for select to anon, authenticated using (true);
drop policy if exists "club officers manage their prompts" on public.club_application_prompts;
create policy "club officers manage their prompts" on public.club_application_prompts
  for all to authenticated using (
    exists (select 1 from public.club_admins ca where ca.club_id = club_application_prompts.club_id and ca.user_id = auth.uid())
    or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
  ) with check (
    exists (select 1 from public.club_admins ca where ca.club_id = club_application_prompts.club_id and ca.user_id = auth.uid())
    or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
  );

drop policy if exists "applicants read their applications" on public.club_applications;
create policy "applicants read their applications" on public.club_applications
  for select to authenticated using (user_id = auth.uid());
drop policy if exists "applicants create their applications" on public.club_applications;
create policy "applicants create their applications" on public.club_applications
  for insert to authenticated with check (user_id = auth.uid() and status = 'draft');
drop policy if exists "applicants update drafts" on public.club_applications;
create policy "applicants update drafts" on public.club_applications
  for update to authenticated using (user_id = auth.uid() and status = 'draft')
  with check (user_id = auth.uid());
drop policy if exists "club officers read applications" on public.club_applications;
create policy "club officers read applications" on public.club_applications
  for select to authenticated using (
    exists (select 1 from public.club_admins ca where ca.club_id = club_applications.club_id and ca.user_id = auth.uid())
    or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
  );
drop policy if exists "club officers review applications" on public.club_applications;
create policy "club officers review applications" on public.club_applications
  for update to authenticated using (
    exists (select 1 from public.club_admins ca where ca.club_id = club_applications.club_id and ca.user_id = auth.uid())
    or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
  ) with check (
    exists (select 1 from public.club_admins ca where ca.club_id = club_applications.club_id and ca.user_id = auth.uid())
    or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
  );

drop policy if exists "applicants read their answers" on public.club_application_answers;
create policy "applicants read their answers" on public.club_application_answers
  for select to authenticated using (exists (
    select 1 from public.club_applications a where a.id = club_application_answers.application_id and a.user_id = auth.uid()
  ));
drop policy if exists "applicants write draft answers" on public.club_application_answers;
create policy "applicants write draft answers" on public.club_application_answers
  for all to authenticated using (exists (
    select 1 from public.club_applications a where a.id = club_application_answers.application_id and a.user_id = auth.uid() and a.status = 'draft'
  )) with check (exists (
    select 1 from public.club_applications a where a.id = club_application_answers.application_id and a.user_id = auth.uid() and a.status = 'draft'
  ));
drop policy if exists "club officers read application answers" on public.club_application_answers;
create policy "club officers read application answers" on public.club_application_answers
  for select to authenticated using (exists (
    select 1 from public.club_applications a join public.club_admins ca on ca.club_id = a.club_id
    where a.id = club_application_answers.application_id and ca.user_id = auth.uid()
  ) or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'));

drop policy if exists "applicants read their resume metadata" on public.club_application_files;
create policy "applicants read their resume metadata" on public.club_application_files
  for select to authenticated using (exists (
    select 1 from public.club_applications a where a.id = club_application_files.application_id and a.user_id = auth.uid()
  ));
drop policy if exists "applicants upload resume metadata to drafts" on public.club_application_files;
create policy "applicants upload resume metadata to drafts" on public.club_application_files
  for all to authenticated using (exists (
    select 1 from public.club_applications a where a.id = club_application_files.application_id and a.user_id = auth.uid() and a.status = 'draft'
  )) with check (exists (
    select 1 from public.club_applications a where a.id = club_application_files.application_id and a.user_id = auth.uid() and a.status = 'draft'
  ));
drop policy if exists "club officers read resume metadata" on public.club_application_files;
create policy "club officers read resume metadata" on public.club_application_files
  for select to authenticated using (exists (
    select 1 from public.club_applications a join public.club_admins ca on ca.club_id = a.club_id
    where a.id = club_application_files.application_id and ca.user_id = auth.uid()
  ) or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'));

-- Keep private files under user/application paths. Officers can read only files
-- attached to applications for a club they administer.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('application-resumes', 'application-resumes', false, 10485760, array['application/pdf'])
on conflict (id) do update set public = false, file_size_limit = 10485760,
  allowed_mime_types = array['application/pdf'];

drop policy if exists "applicants upload their own resumes" on storage.objects;
create policy "applicants upload their own resumes" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'application-resumes'
    and split_part(name, '/', 1) = auth.uid()::text
    and exists (select 1 from public.club_applications a where a.id::text = split_part(name, '/', 2) and a.user_id = auth.uid() and a.status = 'draft')
  );
drop policy if exists "applicants update their own resumes" on storage.objects;
create policy "applicants update their own resumes" on storage.objects
  for update to authenticated using (
    bucket_id = 'application-resumes' and split_part(name, '/', 1) = auth.uid()::text
    and exists (select 1 from public.club_applications a where a.id::text = split_part(name, '/', 2) and a.user_id = auth.uid() and a.status = 'draft')
  ) with check (
    bucket_id = 'application-resumes' and split_part(name, '/', 1) = auth.uid()::text
    and exists (select 1 from public.club_applications a where a.id::text = split_part(name, '/', 2) and a.user_id = auth.uid() and a.status = 'draft')
  );
drop policy if exists "applicants and assigned clubs read resumes" on storage.objects;
create policy "applicants and assigned clubs read resumes" on storage.objects
  for select to authenticated using (
    bucket_id = 'application-resumes' and (
      split_part(name, '/', 1) = auth.uid()::text
      or exists (
        select 1 from public.club_application_files f
        join public.club_applications a on a.id = f.application_id
        join public.club_admins ca on ca.club_id = a.club_id
        where f.storage_path = storage.objects.name and ca.user_id = auth.uid()
      )
      or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
    )
  );
drop policy if exists "applicants delete their own resumes" on storage.objects;
create policy "applicants delete their own resumes" on storage.objects
  for delete to authenticated using (bucket_id = 'application-resumes' and split_part(name, '/', 1) = auth.uid()::text);

-- Generic starter prompts. Clubs can replace these after officer access is set up.
insert into public.club_application_prompts (club_id, prompt, required, max_words, sort_order)
select c.id, p.prompt, p.required, p.max_words, p.sort_order
from public.clubs c
cross join (values
  ('Why are you interested in joining this club, and what would you hope to contribute?', true, 200, 1),
  ('Describe a project, experience, or skill that would help you contribute to this club.', true, 200, 2),
  ('Tell us about a time you worked with others to solve a challenge.', false, 200, 3),
  ('Is there anything else you would like the club to know about you?', false, 150, 4)
) as p(prompt, required, max_words, sort_order)
where not exists (
  select 1 from public.club_application_prompts existing
  where existing.club_id = c.id and existing.prompt = p.prompt
);

-- Platform administrators may manage club listings and officer assignments,
-- but submitted applications, answers, resumes, and officer reviews are scoped
-- to the applicant and the assigned club officers.

drop policy if exists "profiles self read" on public.profiles;
create policy "profiles self read" on public.profiles
  for select to authenticated using (id = auth.uid());

drop policy if exists "club officers read applicants profiles" on public.profiles;
create policy "club officers read applicants profiles" on public.profiles
  for select to authenticated using (exists (
    select 1 from public.club_applications a
    join public.club_admins ca on ca.club_id = a.club_id
    where a.user_id = profiles.id and a.status = 'submitted' and ca.user_id = auth.uid()
      and not public.is_admin()
  ));

drop policy if exists "club officers read applications" on public.club_applications;
create policy "club officers read applications" on public.club_applications
  for select to authenticated using (
    status = 'submitted' and exists (
      select 1 from public.club_admins ca where ca.club_id = club_applications.club_id and ca.user_id = auth.uid()
        and not public.is_admin()
    )
  );

drop policy if exists "club officers review applications" on public.club_applications;
create policy "club officers review applications" on public.club_applications
  for update to authenticated
  using (status = 'submitted' and exists (
    select 1 from public.club_admins ca where ca.club_id = club_applications.club_id and ca.user_id = auth.uid()
      and not public.is_admin()
  ))
  with check (status = 'submitted' and exists (
    select 1 from public.club_admins ca where ca.club_id = club_applications.club_id and ca.user_id = auth.uid()
      and not public.is_admin()
  ));

drop policy if exists "club officers manage their prompts" on public.club_application_prompts;
create policy "club officers manage their prompts" on public.club_application_prompts
  for all to authenticated using (exists (
    select 1 from public.club_admins ca where ca.club_id = club_application_prompts.club_id and ca.user_id = auth.uid()
  )) with check (exists (
    select 1 from public.club_admins ca where ca.club_id = club_application_prompts.club_id and ca.user_id = auth.uid()
  ));

drop policy if exists "club officers read application answers" on public.club_application_answers;
create policy "club officers read application answers" on public.club_application_answers
  for select to authenticated using (exists (
    select 1 from public.club_applications a
    join public.club_admins ca on ca.club_id = a.club_id
  where a.id = club_application_answers.application_id and a.status = 'submitted' and ca.user_id = auth.uid()
    and not public.is_admin()
  ));

drop policy if exists "club officers read resume metadata" on public.club_application_files;
create policy "club officers read resume metadata" on public.club_application_files
  for select to authenticated using (exists (
    select 1 from public.club_applications a
    join public.club_admins ca on ca.club_id = a.club_id
  where a.id = club_application_files.application_id and a.status = 'submitted' and ca.user_id = auth.uid()
    and not public.is_admin()
  ));

drop policy if exists "applicants and assigned clubs read resumes" on storage.objects;
create policy "applicants and assigned clubs read resumes" on storage.objects
  for select to authenticated using (
    bucket_id = 'application-resumes' and (
      split_part(name, '/', 1) = auth.uid()::text or exists (
        select 1 from public.club_application_files f
        join public.club_applications a on a.id = f.application_id
        join public.club_admins ca on ca.club_id = a.club_id
        where f.storage_path = storage.objects.name and a.status = 'submitted' and ca.user_id = auth.uid()
          and not public.is_admin()
      )
    )
  );

drop policy if exists "club officers read review records" on public.club_application_reviews;
create policy "club officers read review records" on public.club_application_reviews
  for select to authenticated using (exists (
    select 1 from public.club_applications a join public.club_admins ca on ca.club_id = a.club_id
    where a.id = club_application_reviews.application_id and ca.user_id = auth.uid() and not public.is_admin()
  ));

drop policy if exists "club officers add own review" on public.club_application_reviews;
create policy "club officers add own review" on public.club_application_reviews
  for insert to authenticated with check (officer_id = auth.uid() and exists (
    select 1 from public.club_applications a join public.club_admins ca on ca.club_id = a.club_id
    where a.id = club_application_reviews.application_id and ca.user_id = auth.uid() and not public.is_admin()
  ));

drop policy if exists "club officers update own review" on public.club_application_reviews;
create policy "club officers update own review" on public.club_application_reviews
  for update to authenticated
  using (officer_id = auth.uid() and exists (
    select 1 from public.club_applications a join public.club_admins ca on ca.club_id = a.club_id
    where a.id = club_application_reviews.application_id and ca.user_id = auth.uid() and not public.is_admin()
  ))
  with check (officer_id = auth.uid() and exists (
    select 1 from public.club_applications a join public.club_admins ca on ca.club_id = a.club_id
    where a.id = club_application_reviews.application_id and ca.user_id = auth.uid() and not public.is_admin()
  ));

drop policy if exists "club officers delete own review" on public.club_application_reviews;
create policy "club officers delete own review" on public.club_application_reviews
  for delete to authenticated using (officer_id = auth.uid() and exists (
    select 1 from public.club_applications a join public.club_admins ca on ca.club_id = a.club_id
    where a.id = club_application_reviews.application_id and ca.user_id = auth.uid() and not public.is_admin()
  ));

drop policy if exists "club officers read co-officer names" on public.profiles;
create policy "club officers read co-officer names" on public.profiles
  for select to authenticated using (exists (
    select 1 from public.club_admins mine
    join public.club_admins peer on peer.club_id = mine.club_id
    where mine.user_id = auth.uid() and peer.user_id = profiles.id and not public.is_admin()
  ));

create or replace function public.protect_club_application_decisions()
returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if new.review_status <> 'applied' or new.status <> 'draft' then
      raise exception 'New applications must start as applicant-owned drafts';
    end if;
    return new;
  end if;
  if new.user_id <> old.user_id or new.club_id <> old.club_id then
    raise exception 'Application ownership cannot be changed';
  end if;
  if new.review_status is distinct from old.review_status then
    if auth.uid() = old.user_id and old.status = 'submitted' and old.review_status = 'applied'
       and new.review_status = 'withdrawn'
       and exists (select 1 from public.clubs c where c.id = old.club_id and c.application_deadline_at is not null and now() < c.application_deadline_at) then
      null;
    elsif not exists (select 1 from public.club_admins ca where ca.club_id = old.club_id and ca.user_id = auth.uid()) then
      raise exception 'Only the applicant may withdraw before the deadline; only the assigned club team may change decisions';
    end if;
  end if;
  if new.status is distinct from old.status then
    if auth.uid() = old.user_id and old.status = 'draft' and new.status = 'submitted' then
      null;
    else
      raise exception 'Only applicants can submit drafts; clubs cannot change submission status';
    end if;
  end if;
  return new;
end;
$$;

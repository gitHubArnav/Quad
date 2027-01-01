-- Restore the platform-admin review path while keeping regular club access
-- scoped to explicit club_admins assignments. Officer invitations are private
-- server-managed records and only become active after the invited email signs in.

drop policy if exists "platform admins read all applications" on public.club_applications;
create policy "platform admins read all applications" on public.club_applications
  for select to authenticated using (public.is_admin() and status = 'submitted');
drop policy if exists "platform admins update all applications" on public.club_applications;
create policy "platform admins update all applications" on public.club_applications
  for update to authenticated using (public.is_admin() and status = 'submitted')
  with check (public.is_admin() and status = 'submitted');

drop policy if exists "platform admins read application answers" on public.club_application_answers;
create policy "platform admins read application answers" on public.club_application_answers
  for select to authenticated using (public.is_admin());
drop policy if exists "platform admins read application files" on public.club_application_files;
create policy "platform admins read application files" on public.club_application_files
  for select to authenticated using (public.is_admin());
drop policy if exists "platform admins read applicant profiles" on public.profiles;
create policy "platform admins read applicant profiles" on public.profiles
  for select to authenticated using (public.is_admin() and exists (
    select 1 from public.club_applications a where a.user_id = profiles.id and a.status = 'submitted'
  ));
drop policy if exists "platform admins manage application prompts" on public.club_application_prompts;
create policy "platform admins manage application prompts" on public.club_application_prompts
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "platform admins read application resumes" on storage.objects;
create policy "platform admins read application resumes" on storage.objects
  for select to authenticated using (bucket_id = 'application-resumes' and public.is_admin());

drop policy if exists "platform admins read application reviews" on public.club_application_reviews;
create policy "platform admins read application reviews" on public.club_application_reviews
  for select to authenticated using (public.is_admin());
drop policy if exists "platform admins add application reviews" on public.club_application_reviews;
create policy "platform admins add application reviews" on public.club_application_reviews
  for insert to authenticated with check (public.is_admin());
drop policy if exists "platform admins update application reviews" on public.club_application_reviews;
create policy "platform admins update application reviews" on public.club_application_reviews
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "platform admins delete application reviews" on public.club_application_reviews;
create policy "platform admins delete application reviews" on public.club_application_reviews
  for delete to authenticated using (public.is_admin());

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
    elsif not public.is_admin() and not exists (select 1 from public.club_admins ca where ca.club_id = old.club_id and ca.user_id = auth.uid()) then
      raise exception 'Only the applicant may withdraw before the deadline; only the assigned club team or a Quad admin may change decisions';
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

create table if not exists public.club_officer_invites (
  club_id text not null references public.clubs(id) on delete cascade,
  email text not null,
  invited_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (club_id, email),
  check (email = lower(btrim(email)))
);
alter table public.club_officer_invites enable row level security;
revoke all on public.club_officer_invites from anon, authenticated;

-- Club members can see the other assigned officers for their own clubs.
drop function if exists public.is_club_officer(uuid, uuid);
create or replace function public.is_club_officer(p_club_id text, p_user_id uuid default auth.uid())
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.club_admins ca where ca.club_id = p_club_id and ca.user_id = p_user_id);
$$;
revoke all on function public.is_club_officer(text, uuid) from public, anon;
grant execute on function public.is_club_officer(text, uuid) to authenticated;

drop policy if exists "club officers read their team assignments" on public.club_admins;
create policy "club officers read their team assignments" on public.club_admins
  for select to authenticated using (public.is_club_officer(club_id));
drop policy if exists "club officers add teammates" on public.club_admins;
create policy "club officers add teammates" on public.club_admins
  for insert to authenticated with check (public.is_club_officer(club_id));
drop policy if exists "club officers remove teammates" on public.club_admins;
create policy "club officers remove teammates" on public.club_admins
  for delete to authenticated using (public.is_club_officer(club_id));

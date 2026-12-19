-- Applicant controlled withdrawal, with the deadline enforced at the database layer.
alter table public.clubs
  add column if not exists application_deadline_at timestamptz;

-- Jan 1, 2027 through the end of the day in Pacific time.
update public.clubs
set application_deadline_at = '2027-01-02 07:59:59+00'::timestamptz
where lower(trim(name)) = lower('Quad Team');

drop policy if exists "applicants withdraw submitted applications before deadline" on public.club_applications;
create policy "applicants withdraw submitted applications before deadline" on public.club_applications
  for update to authenticated
  using (
    user_id = auth.uid() and status = 'submitted' and review_status = 'applied'
    and exists (select 1 from public.clubs c where c.id = club_applications.club_id and c.application_deadline_at > now())
  )
  with check (user_id = auth.uid() and status = 'submitted' and review_status = 'withdrawn');

alter table public.club_applications
  drop constraint if exists club_applications_review_status_check;
alter table public.club_applications
  add constraint club_applications_review_status_check
  check (review_status in ('applied', 'coffee_chat', 'interview', 'accepted', 'waitlisted', 'rejected', 'withdrawn'));

create or replace function public.protect_club_application_decisions()
returns trigger
language plpgsql
set search_path = public
as $$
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
    if auth.uid() = old.user_id
       and old.status = 'submitted'
       and old.review_status = 'applied'
       and new.review_status = 'withdrawn'
       and exists (
         select 1 from public.clubs c
         where c.id = old.club_id
           and c.application_deadline_at is not null
           and now() < c.application_deadline_at
       ) then
      null;
    elsif not (
      exists (select 1 from public.club_admins ca where ca.club_id = old.club_id and ca.user_id = auth.uid())
      or public.is_admin()
    ) then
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

create or replace function public.protect_application_tracker_stage()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_review_status text;
  v_expected_status text := 'interested';
  v_expected_outcome text;
begin
  if tg_op = 'INSERT' then
    if new.pipeline <> 'application' then return new; end if;
    select a.review_status into v_review_status
    from public.club_applications a
    where a.user_id = new.user_id and a.club_id = new.club_id and a.status = 'submitted'
    limit 1;
    if v_review_status in ('coffee_chat', 'interview') then
      v_expected_status := v_review_status;
    elsif v_review_status in ('accepted', 'waitlisted', 'rejected', 'withdrawn') then
      v_expected_status := 'result';
      v_expected_outcome := v_review_status;
    elsif v_review_status = 'applied' then
      v_expected_status := 'applied';
    end if;
    if new.status is distinct from v_expected_status or new.result_outcome is distinct from v_expected_outcome then
      raise exception 'Application stages are set by the club';
    end if;
    return new;
  end if;

  if old.pipeline = 'application' and new.pipeline <> 'application' then
    raise exception 'Submitted applications remain in the application tracker';
  end if;
  if new.pipeline <> 'application' then
    return new;
  end if;

  select a.review_status into v_review_status
  from public.club_applications a
  where a.user_id = old.user_id and a.club_id = old.club_id and a.status = 'submitted'
  limit 1;

  if v_review_status is null then
    v_expected_status := 'interested';
  elsif v_review_status in ('coffee_chat', 'interview') then
    v_expected_status := v_review_status;
  elsif v_review_status in ('accepted', 'waitlisted', 'rejected', 'withdrawn') then
    v_expected_status := 'result';
    v_expected_outcome := v_review_status;
  else
    v_expected_status := 'applied';
  end if;

  if new.status is distinct from v_expected_status or new.result_outcome is distinct from v_expected_outcome then
    raise exception 'Application tracker stages are set by the club';
  end if;
  return new;
end;
$$;

create or replace function public.sync_application_decision_to_tracker()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_status text := 'applied';
  v_outcome text;
  v_source text := 'application';
  v_entry_id uuid;
  v_old_status text;
  v_old_outcome text;
begin
  if new.status <> 'submitted' then return new; end if;
  if tg_op = 'UPDATE' and old.status = 'submitted' and old.review_status = new.review_status then
    return new;
  end if;

  if new.review_status in ('coffee_chat', 'interview') then
    v_status := new.review_status;
  elsif new.review_status in ('accepted', 'waitlisted', 'rejected', 'withdrawn') then
    v_status := 'result';
    v_outcome := new.review_status;
  end if;
  if tg_op = 'UPDATE' and old.status = 'submitted' and auth.uid() is distinct from new.user_id then v_source := 'club'; end if;

  select id, status, result_outcome into v_entry_id, v_old_status, v_old_outcome
  from public.tracker_entries
  where user_id = new.user_id and club_id = new.club_id
  for update;

  if v_entry_id is null then
    insert into public.tracker_entries (user_id, club_id, pipeline, status, result_outcome)
    values (new.user_id, new.club_id, 'application', v_status, v_outcome)
    returning id into v_entry_id;
    v_old_status := null;
  elsif v_old_status is distinct from v_status or v_old_outcome is distinct from v_outcome then
    update public.tracker_entries
    set pipeline = 'application', status = v_status, result_outcome = v_outcome, updated_at = now()
    where id = v_entry_id;
  else
    return new;
  end if;

  insert into public.tracker_status_history (entry_id, from_status, to_status, outcome, source)
  values (v_entry_id, v_old_status, v_status, v_outcome, v_source);
  return new;
end;
$$;

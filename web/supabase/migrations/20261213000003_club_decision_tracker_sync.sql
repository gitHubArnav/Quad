-- Club decisions are authoritative for application-pipeline tracker stages.

alter table public.club_applications
  add column if not exists review_status text not null default 'applied';

alter table public.club_applications
  drop constraint if exists club_applications_review_status_check;
alter table public.club_applications
  add constraint club_applications_review_status_check
  check (review_status in ('applied', 'coffee_chat', 'interview', 'accepted', 'waitlisted', 'rejected'));

alter table public.tracker_status_history
  add column if not exists source text not null default 'student';
alter table public.tracker_status_history
  drop constraint if exists tracker_status_history_source_check;
alter table public.tracker_status_history
  add constraint tracker_status_history_source_check
  check (source in ('student', 'application', 'club'));

create or replace function public.protect_tracker_history_source()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.source <> 'student' and pg_trigger_depth() < 2 then
    raise exception 'Only application workflow triggers can write club notifications';
  end if;
  return new;
end;
$$;

drop trigger if exists protect_tracker_history_source on public.tracker_status_history;
create trigger protect_tracker_history_source
before insert on public.tracker_status_history
for each row execute function public.protect_tracker_history_source();

-- Existing tracker stages may have been manually selected by applicants. Reset
-- application entries to the last club decision (or Interested before submission).
update public.tracker_entries te
set status = case
      when a.review_status in ('coffee_chat', 'interview') then a.review_status
      when a.review_status in ('accepted', 'waitlisted', 'rejected') then 'result'
      when a.status = 'submitted' then 'applied'
      else 'interested'
    end,
    result_outcome = case
      when a.review_status in ('accepted', 'waitlisted', 'rejected') then a.review_status
      else null
    end
from public.club_applications a
where te.user_id = a.user_id and te.club_id = a.club_id and te.pipeline = 'application';

update public.tracker_entries te
set status = 'interested', result_outcome = null
where te.pipeline = 'application'
  and not exists (
    select 1 from public.club_applications a
    where a.user_id = te.user_id and a.club_id = te.club_id and a.status = 'submitted'
  );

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

  if new.review_status is distinct from old.review_status
     and not (
       exists (select 1 from public.club_admins ca where ca.club_id = old.club_id and ca.user_id = auth.uid())
       or public.is_admin()
     ) then
    raise exception 'Only the assigned club team can change application decisions';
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

drop trigger if exists protect_club_application_decisions on public.club_applications;
create trigger protect_club_application_decisions
before insert or update on public.club_applications
for each row execute function public.protect_club_application_decisions();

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
    elsif v_review_status in ('accepted', 'waitlisted', 'rejected') then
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
  elsif v_review_status in ('accepted', 'waitlisted', 'rejected') then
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

drop trigger if exists protect_application_tracker_stage on public.tracker_entries;
create trigger protect_application_tracker_stage
before update of pipeline, status, result_outcome on public.tracker_entries
for each row execute function public.protect_application_tracker_stage();

drop trigger if exists protect_application_tracker_stage_insert on public.tracker_entries;
create trigger protect_application_tracker_stage_insert
before insert on public.tracker_entries
for each row execute function public.protect_application_tracker_stage();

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
  elsif new.review_status in ('accepted', 'waitlisted', 'rejected') then
    v_status := 'result';
    v_outcome := new.review_status;
  end if;
  if tg_op = 'UPDATE' and old.status = 'submitted' then v_source := 'club'; end if;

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

drop trigger if exists sync_application_decision_to_tracker on public.club_applications;
create trigger sync_application_decision_to_tracker
after insert or update of status, review_status on public.club_applications
for each row execute function public.sync_application_decision_to_tracker();

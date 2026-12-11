-- Auth guards, profile creation, RLS policies, views and RPCs (spec Parts 11.2, 11.3).

-- ---------------------------------------------------------------------------
-- is_admin(): security definer so policies can check the caller's role without recursion.
-- ---------------------------------------------------------------------------
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;
grant execute on function public.is_admin() to anon, authenticated;

-- Sign-up is open to any email address (owner decision): no domain guard trigger.
drop trigger if exists enforce_ucla_email on auth.users;
drop function if exists public.enforce_ucla_email();

-- Profile row on first sign-in, with a display name parsed from the email local part.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  local_part text := split_part(new.email, '@', 1);
  first_token text := regexp_replace(split_part(regexp_replace(local_part, '[._-]+', ' ', 'g'), ' ', 1), '[0-9]+', '', 'g');
  parsed text := nullif(initcap(first_token), '');
begin
  insert into public.profiles (id, email, display_name, role)
  values (new.id, new.email, parsed, 'student')
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Users cannot change their own role (or email / ics token directly).
create or replace function public.protect_profile_columns() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.role is distinct from old.role and not public.is_admin() and current_user not in ('postgres','service_role','supabase_admin') then
    raise exception 'role cannot be changed';
  end if;
  if new.email is distinct from old.email and current_user not in ('postgres','service_role','supabase_admin') then
    raise exception 'email cannot be changed here';
  end if;
  return new;
end $$;

drop trigger if exists protect_profile_columns on profiles;
create trigger protect_profile_columns before update on profiles
  for each row execute function public.protect_profile_columns();

create or replace function public.rotate_ics_token() returns text
language plpgsql security definer set search_path = public as $$
declare tok text := encode(gen_random_bytes(24), 'hex');
begin
  update public.profiles set ics_token = tok where id = auth.uid();
  return tok;
end $$;
grant execute on function public.rotate_ics_token() to authenticated;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table majors enable row level security;
alter table clubs enable row level security;
alter table club_slug_redirects enable row level security;
alter table recruitment_cycles enable row level security;
alter table essay_prompts enable row level security;
alter table club_events enable row level security;
alter table profiles enable row level security;
alter table user_clubs enable row level security;
alter table tracker_entries enable row level security;
alter table tracker_status_history enable row level security;
alter table reminders enable row level security;
alter table personal_events enable row level security;
alter table calendar_inclusions enable row level security;
alter table calendar_exclusions enable row level security;
alter table club_views enable row level security;
alter table club_suggestions enable row level security;
alter table feedback enable row level security;
alter table google_connections enable row level security;
alter table calendar_sync_items enable row level security;

-- Public reference data: readable by everyone, writable by admins.
do $$
declare t text;
begin
  foreach t in array array['majors','clubs','club_slug_redirects','recruitment_cycles','essay_prompts'] loop
    execute format('drop policy if exists "%1$s read" on %1$I', t);
    execute format('create policy "%1$s read" on %1$I for select to anon, authenticated using (true)', t);
    execute format('drop policy if exists "%1$s admin write" on %1$I', t);
    execute format('create policy "%1$s admin write" on %1$I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;

drop policy if exists "club_events read" on club_events;
create policy "club_events read" on club_events for select to anon, authenticated using (is_public or public.is_admin());
drop policy if exists "club_events admin write" on club_events;
create policy "club_events admin write" on club_events for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Profiles.
drop policy if exists "profiles self read" on profiles;
create policy "profiles self read" on profiles for select to authenticated using (id = auth.uid() or public.is_admin());
drop policy if exists "profiles self update" on profiles;
create policy "profiles self update" on profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- Own rows only.
do $$
declare t text;
begin
  foreach t in array array['user_clubs','tracker_entries','reminders','personal_events','calendar_inclusions','calendar_exclusions','club_views'] loop
    execute format('drop policy if exists "%1$s own" on %1$I', t);
    execute format('create policy "%1$s own" on %1$I for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;

drop policy if exists "tracker_status_history own" on tracker_status_history;
create policy "tracker_status_history own" on tracker_status_history for all to authenticated
  using (exists (select 1 from tracker_entries e where e.id = entry_id and e.user_id = auth.uid()))
  with check (exists (select 1 from tracker_entries e where e.id = entry_id and e.user_id = auth.uid()));

-- Suggestions and feedback: insert/select own; admins read and update all.
do $$
declare t text;
begin
  foreach t in array array['club_suggestions','feedback'] loop
    execute format('drop policy if exists "%1$s insert own" on %1$I', t);
    execute format('create policy "%1$s insert own" on %1$I for insert to authenticated with check (user_id = auth.uid())', t);
    execute format('drop policy if exists "%1$s select own" on %1$I', t);
    execute format('create policy "%1$s select own" on %1$I for select to authenticated using (user_id = auth.uid() or public.is_admin())', t);
    execute format('drop policy if exists "%1$s admin update" on %1$I', t);
    execute format('create policy "%1$s admin update" on %1$I for update to authenticated using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;

-- google_connections, calendar_sync_items: no policies (deny all for clients).

-- ---------------------------------------------------------------------------
-- Aggregate views (owner rights, so they see all rows but expose only counts).
-- ---------------------------------------------------------------------------
create or replace view club_save_counts as
  select club_id, count(*)::int as count from user_clubs where saved group by club_id;

create or replace view club_major_save_counts as
  select uc.club_id, m.major, count(*)::int as count
  from user_clubs uc
  join profiles p on p.id = uc.user_id
  cross join lateral unnest(p.majors) as m(major)
  where uc.saved
  group by uc.club_id, m.major;

grant select on club_save_counts, club_major_save_counts to anon, authenticated;

-- ---------------------------------------------------------------------------
-- get_user_calendar: union of included items (Part 10.5) for auth.uid().
-- ---------------------------------------------------------------------------
create or replace function public.get_user_calendar(p_from timestamptz, p_to timestamptz)
returns table (
  kind text,
  source_id uuid,
  type text,
  title text,
  starts_at timestamptz,
  ends_at timestamptz,
  all_day boolean,
  location text,
  url text,
  description text,
  club_id uuid,
  inclusion text
)
language sql stable security invoker set search_path = public as $$
  with me as (select * from profiles where id = auth.uid()),
  tracked as (select te.club_id, te.pipeline from tracker_entries te where te.user_id = auth.uid())
  -- 1. club events of tracked clubs (auto-add on, not hidden)
  select 'club_event', e.id, e.type::text, e.title, e.starts_at, e.ends_at, e.all_day, e.location, e.url, e.description, e.club_id, 'auto'
  from club_events e
  join tracked t on t.club_id = e.club_id
  join me on me.auto_add_tracked_events
  where e.starts_at < p_to and coalesce(e.ends_at, e.starts_at) >= p_from
    and not exists (select 1 from calendar_exclusions x where x.user_id = auth.uid() and x.club_event_id = e.id)
  union
  -- 2. explicitly added club events
  select 'club_event', e.id, e.type::text, e.title, e.starts_at, e.ends_at, e.all_day, e.location, e.url, e.description, e.club_id, 'explicit'
  from club_events e
  join calendar_inclusions i on i.club_event_id = e.id and i.user_id = auth.uid()
  where e.starts_at < p_to and coalesce(e.ends_at, e.starts_at) >= p_from
    and not exists (
      select 1 from tracked t join me on me.auto_add_tracked_events
      where t.club_id = e.club_id
        and not exists (select 1 from calendar_exclusions x where x.user_id = auth.uid() and x.club_event_id = e.id)
    )
  union
  -- 3. application deadlines of tracked application clubs
  select 'deadline', c.id, 'deadline', 'Application deadline', c.deadline_at, null, false, null, c.apply_url, null, c.club_id, 'auto'
  from recruitment_cycles c
  join tracked t on t.club_id = c.club_id and t.pipeline = 'application'
  where c.deadline_at is not null and c.deadline_at >= p_from and c.deadline_at < p_to
  union
  -- 4. personal events
  select 'personal_event', p.id, p.type::text, p.title, p.starts_at, p.ends_at, p.all_day, p.location, null, p.notes, p.club_id, null
  from personal_events p
  where p.user_id = auth.uid() and p.starts_at < p_to and coalesce(p.ends_at, p.starts_at) >= p_from
  union
  -- 5. reminders
  select 'reminder', r.id, 'reminder', r.text, r.remind_at, null, false, null, null, null, te.club_id, null
  from reminders r
  left join tracker_entries te on te.id = r.entry_id
  where r.user_id = auth.uid() and not r.done and r.remind_at >= p_from and r.remind_at < p_to;
$$;
grant execute on function public.get_user_calendar(timestamptz, timestamptz) to authenticated;

-- Per-user rate-limit helper for suggestions and feedback (counts today's rows).
create or replace function public.count_today(p_table text) returns integer
language plpgsql stable security invoker set search_path = public as $$
declare n integer;
begin
  if p_table = 'club_suggestions' then
    select count(*) into n from club_suggestions where user_id = auth.uid() and created_at > now() - interval '1 day';
  elsif p_table = 'feedback' then
    select count(*) into n from feedback where user_id = auth.uid() and created_at > now() - interval '1 day';
  else
    raise exception 'unknown table';
  end if;
  return n;
end $$;
grant execute on function public.count_today(text) to authenticated;

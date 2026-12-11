-- Campus Ledger schema extension. Existing club IDs remain text so legacy /clubs/[slug]
-- links and the supplied org-* records continue to work while name-based slugs are added.
create extension if not exists pgcrypto;

alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('student', 'club_admin', 'admin'));
alter table public.profiles
  add column if not exists display_name text,
  add column if not exists year text check (year is null or year in ('first','second','third','fourth_plus','transfer','graduate')),
  add column if not exists majors text[] not null default '{}',
  add column if not exists minors text[] not null default '{}',
  add column if not exists undeclared boolean not null default false,
  add column if not exists goals text[] not null default '{}',
  add column if not exists hours_bucket text check (hours_bucket is null or hours_bucket in ('lt3','3to5','6to10','10plus')),
  add column if not exists club_type_pref text not null default 'both' check (club_type_pref in ('application','open','both')),
  add column if not exists available_days smallint[] not null default '{1,2,3,4,5,6,7}',
  add column if not exists include_grad_clubs boolean not null default false,
  add column if not exists auto_add_tracked_events boolean not null default true,
  add column if not exists google_include_reminders boolean not null default true,
  add column if not exists email_reminders boolean not null default false,
  add column if not exists daily_digest boolean not null default false,
  add column if not exists preferences jsonb not null default '{}'::jsonb,
  add column if not exists onboarding_step smallint not null default 1,
  add column if not exists onboarding_completed_at timestamptz,
  add column if not exists ics_token text unique default encode(gen_random_bytes(24), 'hex');

update public.profiles set display_name = coalesce(nullif(full_name, ''), split_part(email, '@', 1)) where display_name is null;

alter table public.clubs
  add column if not exists slug text,
  add column if not exists sole_id integer,
  add column if not exists sole_verified boolean not null default true,
  add column if not exists sole_category_1 text,
  add column if not exists sole_category_2 text,
  add column if not exists member_type text not null default 'undergraduate' check (member_type in ('undergraduate','graduate','both')),
  add column if not exists advisor text,
  add column if not exists contact_email text,
  add column if not exists short_description text check (short_description is null or char_length(short_description) <= 160),
  add column if not exists about text,
  add column if not exists activities text[] not null default '{}',
  add column if not exists instagram_url text,
  add column if not exists linkedin_url text,
  add column if not exists commitment_min_hours smallint check (commitment_min_hours is null or commitment_min_hours between 0 and 40),
  add column if not exists commitment_max_hours smallint check (commitment_max_hours is null or commitment_max_hours between 0 and 40),
  add column if not exists meeting_days smallint[] not null default '{}',
  add column if not exists meeting_time text,
  add column if not exists meeting_format text check (meeting_format is null or meeting_format in ('in_person','hybrid','online')),
  add column if not exists meeting_location text,
  add column if not exists source_list text;

update public.clubs set slug = trim(both '-' from regexp_replace(lower(name), '[^a-z0-9]+', '-', 'g')) where slug is null or slug = '';
with duplicates as (
  select id, slug, row_number() over (partition by slug order by id) as row_number from public.clubs
)
update public.clubs c set slug = c.slug || '-' || c.id from duplicates d where c.id = d.id and d.row_number > 1;
create unique index if not exists clubs_slug_unique on public.clubs(slug);

create table if not exists public.majors (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  mapped_categories text[] not null default '{}',
  mapped_tags text[] not null default '{}'
);
alter table public.majors enable row level security;
drop policy if exists "Anyone can read majors" on public.majors;
create policy "Anyone can read majors" on public.majors for select to anon, authenticated using (true);
grant select on public.majors to anon, authenticated;

insert into public.majors (name, mapped_categories, mapped_tags) values
  ('Statistics and Data Science', array['STEM', 'Business & Finance']::text[], array['data', 'quant', 'ai']::text[]),
  ('Economics', array['Business & Finance']::text[], array['economics', 'policy']::text[]),
  ('Business Economics', array['Business & Finance']::text[], array['economics']::text[]),
  ('Mathematics', array['STEM', 'Business & Finance']::text[], array['quant', 'data']::text[]),
  ('Mathematics/Economics', array['STEM', 'Business & Finance']::text[], array['quant', 'economics']::text[]),
  ('Mathematics of Computation', array['STEM']::text[], array['data', 'ai']::text[]),
  ('Computer Science', array['STEM']::text[], array['ai', 'data', 'software']::text[]),
  ('Computer Science and Engineering', array['STEM']::text[], array['ai', 'software']::text[]),
  ('Computer Engineering', array['STEM']::text[], array['hardware']::text[]),
  ('Electrical Engineering', array['STEM']::text[], array['hardware']::text[]),
  ('Mechanical Engineering', array['STEM']::text[], array['robotics', 'aerospace']::text[]),
  ('Aerospace Engineering', array['STEM']::text[], array['aerospace']::text[]),
  ('Civil Engineering', array['STEM']::text[], array['sustainability']::text[]),
  ('Chemical Engineering', array['STEM']::text[], array['sustainability']::text[]),
  ('Bioengineering', array['STEM']::text[], array['health']::text[]),
  ('Materials Engineering', array['STEM']::text[], array['hardware']::text[]),
  ('Cognitive Science', array['STEM']::text[], array['ai', 'data', 'design']::text[]),
  ('Psychology', array['STEM', 'Business & Finance']::text[], array['health']::text[]),
  ('Political Science', array['Business & Finance']::text[], array['policy', 'pre-law']::text[]),
  ('Communication', array['Business & Finance']::text[], array['marketing', 'media']::text[]),
  ('Global Studies', array['Business & Finance']::text[], array['policy', 'international']::text[]),
  ('Public Affairs', array['Business & Finance']::text[], array['policy', 'service']::text[]),
  ('Sociology', array['Business & Finance']::text[], array['service']::text[]),
  ('History', '{}'::text[], array['policy', 'pre-law']::text[]),
  ('English', '{}'::text[], array['media', 'pre-law']::text[]),
  ('Physics', array['STEM']::text[], array['research']::text[]),
  ('Astrophysics', array['STEM']::text[], array['research']::text[]),
  ('Chemistry', array['STEM']::text[], array['research']::text[]),
  ('Biology', array['STEM']::text[], array['research', 'health']::text[]),
  ('Molecular, Cell, and Developmental Biology', array['STEM']::text[], array['research', 'health']::text[]),
  ('Neuroscience', array['STEM']::text[], array['research', 'health']::text[]),
  ('Psychobiology', array['STEM']::text[], array['research', 'health']::text[]),
  ('Nursing', '{}'::text[], array['health']::text[]),
  ('Design Media Arts', array['STEM']::text[], array['design', 'media']::text[]),
  ('Film and Television', '{}'::text[], array['media']::text[]),
  ('Undeclared', '{}'::text[], '{}'::text[])
on conflict (name) do update set mapped_categories = excluded.mapped_categories, mapped_tags = excluded.mapped_tags;


create or replace function public.is_quad_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin');
$$;
revoke all on function public.is_quad_admin() from public, anon;
grant execute on function public.is_quad_admin() to authenticated;

create table if not exists public.user_clubs (
  user_id uuid not null references public.profiles(id) on delete cascade,
  club_id text not null references public.clubs(id) on delete cascade,
  saved boolean not null default false,
  saved_at timestamptz,
  dismissed boolean not null default false,
  dismissed_at timestamptz,
  primary key (user_id, club_id)
);
alter table public.user_clubs enable row level security;
drop policy if exists "Users manage own club shelf" on public.user_clubs;
create policy "Users manage own club shelf" on public.user_clubs for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select, insert, update, delete on public.user_clubs to authenticated;

insert into public.user_clubs (user_id, club_id, saved, saved_at)
select user_id, club_id, true, created_at from public.saved_clubs
on conflict (user_id, club_id) do update set saved = true, saved_at = coalesce(public.user_clubs.saved_at, excluded.saved_at);

create table if not exists public.tracker_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  club_id text not null references public.clubs(id) on delete cascade,
  pipeline text not null default 'application' check (pipeline in ('application','open')),
  status text not null default 'interested' check (status in ('interested','applied','coffee_chat','interview','result','attended','member')),
  result_outcome text check (result_outcome is null or result_outcome in ('accepted','waitlisted','rejected','withdrawn')),
  notes text not null default '',
  coffee_chat_at timestamptz,
  interview_at timestamptz,
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, club_id),
  check ((status = 'result') = (result_outcome is not null))
);
alter table public.tracker_entries enable row level security;
drop policy if exists "Students manage own tracker entries" on public.tracker_entries;
create policy "Students manage own tracker entries" on public.tracker_entries for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select, insert, update, delete on public.tracker_entries to authenticated;

insert into public.tracker_entries (user_id, club_id, pipeline, status, result_outcome, notes, created_at, updated_at)
select app.user_id, app.club_id,
  case when c.membership_type = 'open' then 'open' else 'application' end,
  case app.status
    when 'submitted' then 'applied'
    when 'interview' then 'interview'
    when 'accepted' then 'result'
    when 'rejected' then 'result'
    when 'withdrawn' then 'result'
    else 'interested'
  end,
  case app.status when 'accepted' then 'accepted' when 'rejected' then 'rejected' when 'withdrawn' then 'withdrawn' else null end,
  app.note, app.created_at, app.updated_at
from public.club_applications app
join public.clubs c on c.id = app.club_id
where app.status in ('drafting','ready','submitted','interview','accepted','rejected','withdrawn')
on conflict (user_id, club_id) do nothing;

create table if not exists public.tracker_status_history (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null references public.tracker_entries(id) on delete cascade,
  from_status text,
  to_status text not null,
  outcome text,
  changed_at timestamptz not null default now()
);
alter table public.tracker_status_history enable row level security;
drop policy if exists "Students read own tracker history" on public.tracker_status_history;
create policy "Students read own tracker history" on public.tracker_status_history for select to authenticated
  using (exists (select 1 from public.tracker_entries e where e.id = entry_id and e.user_id = (select auth.uid())));
drop policy if exists "Students add own tracker history" on public.tracker_status_history;
create policy "Students add own tracker history" on public.tracker_status_history for insert to authenticated
  with check (exists (select 1 from public.tracker_entries e where e.id = entry_id and e.user_id = (select auth.uid())));
grant select, insert on public.tracker_status_history to authenticated;

create table if not exists public.personal_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  club_id text references public.clubs(id) on delete set null,
  entry_id uuid references public.tracker_entries(id) on delete set null,
  type text not null default 'personal' check (type in ('personal','coffee_chat','interview','info_session','general_meeting','recruitment_event','deadline')),
  title text not null,
  starts_at timestamptz not null,
  ends_at timestamptz,
  all_day boolean not null default false,
  location text,
  notes text,
  reminder_minutes integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at is null or ends_at > starts_at)
);
alter table public.personal_events enable row level security;
drop policy if exists "Users manage own personal events" on public.personal_events;
create policy "Users manage own personal events" on public.personal_events for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select, insert, update, delete on public.personal_events to authenticated;

create table if not exists public.reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  entry_id uuid references public.tracker_entries(id) on delete cascade,
  personal_event_id uuid references public.personal_events(id) on delete cascade,
  text text not null,
  remind_at timestamptz not null,
  relative_to text check (relative_to is null or relative_to = 'deadline'),
  offset_minutes integer,
  done boolean not null default false,
  emailed_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.reminders enable row level security;
drop policy if exists "Users manage own reminders" on public.reminders;
create policy "Users manage own reminders" on public.reminders for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select, insert, update, delete on public.reminders to authenticated;

create table if not exists public.calendar_inclusions (
  user_id uuid not null references public.profiles(id) on delete cascade,
  club_event_id uuid not null references public.club_events(id) on delete cascade,
  primary key (user_id, club_event_id)
);
create table if not exists public.calendar_exclusions (
  user_id uuid not null references public.profiles(id) on delete cascade,
  club_event_id uuid not null references public.club_events(id) on delete cascade,
  primary key (user_id, club_event_id)
);
alter table public.calendar_inclusions enable row level security;
alter table public.calendar_exclusions enable row level security;
drop policy if exists "Users manage own calendar inclusions" on public.calendar_inclusions;
create policy "Users manage own calendar inclusions" on public.calendar_inclusions for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "Users manage own calendar exclusions" on public.calendar_exclusions;
create policy "Users manage own calendar exclusions" on public.calendar_exclusions for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select, insert, update, delete on public.calendar_inclusions, public.calendar_exclusions to authenticated;

create table if not exists public.club_views (
  user_id uuid not null references public.profiles(id) on delete cascade,
  club_id text not null references public.clubs(id) on delete cascade,
  viewed_at timestamptz not null default now(),
  primary key (user_id, club_id)
);
alter table public.club_views enable row level security;
drop policy if exists "Users manage own club views" on public.club_views;
create policy "Users manage own club views" on public.club_views for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select, insert, update, delete on public.club_views to authenticated;

create table if not exists public.club_slug_redirects (
  old_slug text primary key,
  club_id text references public.clubs(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.club_slug_redirects enable row level security;
drop policy if exists "Public can read club slug redirects" on public.club_slug_redirects;
create policy "Public can read club slug redirects" on public.club_slug_redirects for select to anon, authenticated using (true);
drop policy if exists "Admins manage club slug redirects" on public.club_slug_redirects;
create policy "Admins manage club slug redirects" on public.club_slug_redirects for all to authenticated using (public.is_quad_admin()) with check (public.is_quad_admin());
grant select on public.club_slug_redirects to anon, authenticated;
grant insert, update, delete on public.club_slug_redirects to authenticated;

create table if not exists public.club_suggestions (
  id uuid primary key default gen_random_uuid(),
  club_id text not null references public.clubs(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  field text not null,
  details text not null check (char_length(details) <= 1000),
  source_url text,
  status text not null default 'open' check (status in ('open','done','dismissed')),
  created_at timestamptz not null default now()
);
alter table public.club_suggestions enable row level security;
drop policy if exists "Users submit own club suggestions" on public.club_suggestions;
create policy "Users submit own club suggestions" on public.club_suggestions for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "Users read own club suggestions" on public.club_suggestions;
create policy "Users read own club suggestions" on public.club_suggestions for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "Admins manage suggestions" on public.club_suggestions;
create policy "Admins manage suggestions" on public.club_suggestions for all to authenticated using (public.is_quad_admin()) with check (public.is_quad_admin());
grant select, insert on public.club_suggestions to authenticated;
grant update, delete on public.club_suggestions to authenticated;

create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  type text not null check (type in ('bug','idea','question')),
  message text not null check (char_length(message) <= 2000),
  page text,
  created_at timestamptz not null default now()
);
alter table public.feedback enable row level security;
drop policy if exists "Users submit feedback" on public.feedback;
create policy "Users submit feedback" on public.feedback for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "Users read own feedback" on public.feedback;
create policy "Users read own feedback" on public.feedback for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "Admins read feedback" on public.feedback;
create policy "Admins read feedback" on public.feedback for select to authenticated using (public.is_quad_admin());
grant select, insert on public.feedback to authenticated;

create table if not exists public.recruitment_cycles (
  id uuid primary key default gen_random_uuid(),
  club_id text not null references public.clubs(id) on delete cascade,
  term text not null check (term in ('fall','winter','spring','summer')),
  year smallint not null,
  opens_at timestamptz,
  deadline_at timestamptz,
  decisions_at timestamptz,
  apply_url text,
  has_info_session boolean not null default false,
  has_coffee_chats boolean not null default false,
  has_interviews boolean not null default false,
  requirements text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (club_id, term, year)
);
create table if not exists public.essay_prompts (
  id uuid primary key default gen_random_uuid(),
  cycle_id uuid not null references public.recruitment_cycles(id) on delete cascade,
  position smallint not null default 0,
  prompt text not null,
  word_limit smallint,
  char_limit smallint
);
alter table public.recruitment_cycles enable row level security;
alter table public.essay_prompts enable row level security;
drop policy if exists "Public can read recruitment cycles" on public.recruitment_cycles;
create policy "Public can read recruitment cycles" on public.recruitment_cycles for select to anon, authenticated using (true);
drop policy if exists "Admins manage recruitment cycles" on public.recruitment_cycles;
create policy "Admins manage recruitment cycles" on public.recruitment_cycles for all to authenticated using (public.is_quad_admin()) with check (public.is_quad_admin());
drop policy if exists "Public can read essay prompts" on public.essay_prompts;
create policy "Public can read essay prompts" on public.essay_prompts for select to anon, authenticated using (true);
drop policy if exists "Admins manage essay prompts" on public.essay_prompts;
create policy "Admins manage essay prompts" on public.essay_prompts for all to authenticated using (public.is_quad_admin()) with check (public.is_quad_admin());
grant select on public.recruitment_cycles, public.essay_prompts to anon, authenticated;
grant insert, update, delete on public.recruitment_cycles, public.essay_prompts to authenticated;

create table if not exists public.google_connections (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  google_email text not null,
  refresh_token_enc text not null,
  access_token_enc text,
  access_token_expires_at timestamptz,
  scope text not null,
  quad_calendar_id text,
  status text not null default 'active' check (status in ('active','error','revoked')),
  last_error text,
  last_synced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.calendar_sync_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  source_type text not null check (source_type in ('club_event','deadline','personal_event','reminder')),
  source_id uuid not null,
  google_event_id text,
  desired_state text not null check (desired_state in ('present','absent')),
  dirty boolean not null default true,
  attempts smallint not null default 0,
  next_attempt_at timestamptz not null default now(),
  last_error text,
  last_synced_at timestamptz,
  unique (user_id, source_type, source_id)
);
alter table public.google_connections enable row level security;
alter table public.calendar_sync_items enable row level security;
-- No client policies: tokens and sync work are server-only.

create index if not exists recruitment_cycles_deadline_idx on public.recruitment_cycles(club_id, deadline_at);
create index if not exists tracker_entries_user_status_idx on public.tracker_entries(user_id, status);
create index if not exists reminders_due_idx on public.reminders(user_id, remind_at) where done = false;
create index if not exists calendar_sync_dirty_idx on public.calendar_sync_items(dirty, next_attempt_at);

drop policy if exists "Quad admins manage clubs" on public.clubs;
create policy "Quad admins manage clubs" on public.clubs for all to authenticated
  using (public.is_quad_admin()) with check (public.is_quad_admin());
grant insert, update, delete on public.clubs to authenticated;
drop policy if exists "Quad admins manage all club events" on public.club_events;
create policy "Quad admins manage all club events" on public.club_events for all to authenticated
  using (public.is_quad_admin()) with check (public.is_quad_admin());
grant insert, update, delete on public.club_events to authenticated;

create or replace view public.club_save_counts as
  select club_id, count(*)::bigint as save_count from public.user_clubs where saved group by club_id;
grant select on public.club_save_counts to anon, authenticated;

-- Install as Supabase Before User Created hook. Only these exact UCLA domains are accepted.
create or replace function public.enforce_quad_ucla_email(event jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare user_email text := lower(coalesce(event -> 'user' ->> 'email', ''));
begin
  if user_email !~ '^[^@]+@(g\.)?ucla\.edu$' then
    return jsonb_build_object('error', jsonb_build_object('http_code', 400, 'message', 'Use your UCLA email (ending in ucla.edu).'));
  end if;
  return jsonb_build_object('user', event -> 'user');
end;
$$;
revoke all on function public.enforce_quad_ucla_email(jsonb) from public, anon, authenticated;
grant execute on function public.enforce_quad_ucla_email(jsonb) to supabase_auth_admin;

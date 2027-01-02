-- Quad schema (spec Part 11.3). Idempotent: safe to re-run.
create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Shared helpers
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
do $$ begin create type club_selectivity as enum ('application','open','unknown'); exception when duplicate_object then null; end $$;
do $$ begin create type member_type as enum ('undergraduate','graduate','both'); exception when duplicate_object then null; end $$;
do $$ begin create type meeting_format as enum ('in_person','hybrid','online'); exception when duplicate_object then null; end $$;
do $$ begin create type term as enum ('fall','winter','spring','summer'); exception when duplicate_object then null; end $$;
do $$ begin create type club_event_type as enum ('info_session','general_meeting','coffee_chat','interview','deadline','recruitment_event'); exception when duplicate_object then null; end $$;
do $$ begin create type pipeline as enum ('application','open'); exception when duplicate_object then null; end $$;
do $$ begin create type tracker_status as enum ('interested','applied','coffee_chat','interview','result','attended','member'); exception when duplicate_object then null; end $$;
do $$ begin create type result_outcome as enum ('accepted','waitlisted','rejected','withdrawn'); exception when duplicate_object then null; end $$;
do $$ begin create type personal_event_type as enum ('personal','coffee_chat','interview','info_session','general_meeting','recruitment_event','deadline'); exception when duplicate_object then null; end $$;
do $$ begin create type sync_source as enum ('club_event','deadline','personal_event','reminder'); exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------------
-- Reference data
-- ---------------------------------------------------------------------------
create table if not exists majors (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  mapped_categories text[] not null default '{}',
  mapped_tags text[] not null default '{}'
);

create table if not exists clubs (
  id uuid primary key default gen_random_uuid(),
  sole_id integer unique,
  sole_verified boolean not null default true,
  name text not null,
  slug text not null unique,
  is_listed boolean not null default false,
  category text not null,
  tags text[] not null default '{}',
  sole_category_1 text,
  sole_category_2 text,
  member_type member_type not null default 'undergraduate',
  advisor text,
  contact_email text,
  short_description text check (char_length(short_description) <= 160),
  about text,
  activities text[] not null default '{}',
  logo_url text,
  website_url text,
  instagram_url text,
  linkedin_url text,
  apply_url text,
  selectivity club_selectivity not null default 'unknown',
  commitment_min_hours smallint check (commitment_min_hours between 0 and 40),
  commitment_max_hours smallint check (commitment_max_hours between 0 and 40),
  meeting_days smallint[] not null default '{}',
  meeting_time text,
  meeting_format meeting_format,
  meeting_location text,
  majors text[] not null default '{}',
  source_list text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists club_slug_redirects (
  old_slug text primary key,
  club_id uuid references clubs(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists recruitment_cycles (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references clubs(id) on delete cascade,
  term term not null,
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

create table if not exists essay_prompts (
  id uuid primary key default gen_random_uuid(),
  cycle_id uuid not null references recruitment_cycles(id) on delete cascade,
  position smallint not null,
  prompt text not null,
  word_limit smallint,
  char_limit smallint
);

create table if not exists club_events (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references clubs(id) on delete cascade,
  cycle_id uuid references recruitment_cycles(id) on delete set null,
  type club_event_type not null,
  title text not null,
  starts_at timestamptz not null,
  ends_at timestamptz,
  all_day boolean not null default false,
  location text,
  url text,
  description text,
  is_public boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- User data
-- ---------------------------------------------------------------------------
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  display_name text,
  role text not null default 'student' check (role in ('student','admin')),
  year text check (year in ('first','second','third','fourth_plus','transfer','graduate')),
  majors text[] not null default '{}',
  minors text[] not null default '{}',
  undeclared boolean not null default false,
  interests text[] not null default '{}',
  goals text[] not null default '{}',
  hours_bucket text check (hours_bucket in ('lt3','3to5','6to10','10plus')),
  club_type_pref text not null default 'both' check (club_type_pref in ('application','open','both')),
  available_days smallint[] not null default '{1,2,3,4,5,6,7}',
  include_grad_clubs boolean not null default false,
  auto_add_tracked_events boolean not null default true,
  google_include_reminders boolean not null default true,
  email_reminders boolean not null default false,
  daily_digest boolean not null default false,
  preferences jsonb not null default '{}',
  onboarding_step smallint not null default 1,
  onboarding_completed_at timestamptz,
  ics_token text not null unique default encode(gen_random_bytes(24),'hex'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists user_clubs (
  user_id uuid not null references profiles(id) on delete cascade,
  club_id uuid not null references clubs(id) on delete cascade,
  saved boolean not null default false,
  saved_at timestamptz,
  dismissed boolean not null default false,
  dismissed_at timestamptz,
  primary key (user_id, club_id)
);

create table if not exists tracker_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  club_id uuid not null references clubs(id) on delete cascade,
  pipeline pipeline not null,
  status tracker_status not null default 'interested',
  result_outcome result_outcome,
  notes text not null default '',
  coffee_chat_at timestamptz,
  interview_at timestamptz,
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, club_id),
  check ((status = 'result') = (result_outcome is not null))
);

create table if not exists tracker_status_history (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null references tracker_entries(id) on delete cascade,
  from_status tracker_status,
  to_status tracker_status not null,
  outcome result_outcome,
  changed_at timestamptz not null default now()
);

create table if not exists reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  entry_id uuid references tracker_entries(id) on delete cascade,
  personal_event_id uuid,
  text text not null,
  remind_at timestamptz not null,
  relative_to text check (relative_to in ('deadline')),
  offset_minutes integer,
  done boolean not null default false,
  emailed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists personal_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  club_id uuid references clubs(id) on delete set null,
  entry_id uuid references tracker_entries(id) on delete set null,
  type personal_event_type not null default 'personal',
  title text not null,
  starts_at timestamptz not null,
  ends_at timestamptz,
  all_day boolean not null default false,
  location text,
  notes text,
  reminder_minutes integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

do $$ begin
  alter table reminders add constraint reminders_personal_event_fk
    foreign key (personal_event_id) references personal_events(id) on delete cascade;
exception when duplicate_object then null; end $$;

create table if not exists calendar_inclusions (
  user_id uuid not null references profiles(id) on delete cascade,
  club_event_id uuid not null references club_events(id) on delete cascade,
  primary key (user_id, club_event_id)
);

create table if not exists calendar_exclusions (
  user_id uuid not null references profiles(id) on delete cascade,
  club_event_id uuid not null references club_events(id) on delete cascade,
  primary key (user_id, club_event_id)
);

create table if not exists club_views (
  user_id uuid not null references profiles(id) on delete cascade,
  club_id uuid not null references clubs(id) on delete cascade,
  viewed_at timestamptz not null default now(),
  primary key (user_id, club_id)
);

create table if not exists club_suggestions (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references clubs(id) on delete cascade,
  user_id uuid references profiles(id) on delete set null,
  field text not null,
  details text not null check (char_length(details) <= 1000),
  source_url text,
  status text not null default 'open' check (status in ('open','done','dismissed')),
  created_at timestamptz not null default now()
);

create table if not exists feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id) on delete set null,
  type text not null check (type in ('bug','idea','question')),
  message text not null check (char_length(message) <= 2000),
  page text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- External calendar integration (service role only)
-- ---------------------------------------------------------------------------
create table if not exists google_connections (
  user_id uuid primary key references profiles(id) on delete cascade,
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

create table if not exists calendar_sync_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  source_type sync_source not null,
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

-- ---------------------------------------------------------------------------
-- updated_at triggers
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['clubs','recruitment_cycles','club_events','profiles','tracker_entries','personal_events','google_connections'] loop
    execute format('drop trigger if exists set_updated_at on %I', t);
    execute format('create trigger set_updated_at before update on %I for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------
create index if not exists clubs_category_idx on clubs (category);
create index if not exists clubs_tags_idx on clubs using gin (tags);
create index if not exists clubs_lower_name_idx on clubs (lower(name));
create index if not exists club_events_club_starts_idx on club_events (club_id, starts_at);
create index if not exists recruitment_cycles_club_deadline_idx on recruitment_cycles (club_id, deadline_at);
create index if not exists user_clubs_saved_idx on user_clubs (user_id) where saved;
create index if not exists tracker_entries_user_status_idx on tracker_entries (user_id, status);
create index if not exists reminders_user_remind_idx on reminders (user_id, remind_at) where not done;
create index if not exists calendar_sync_items_dirty_idx on calendar_sync_items (dirty, next_attempt_at);

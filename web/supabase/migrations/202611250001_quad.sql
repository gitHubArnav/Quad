-- Quad's shared UCLA club directory and private student application data.
-- Run this file in Supabase SQL Editor before running seed.sql.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  major text,
  interests text[] not null default '{}',
  role text not null default 'student' check (role in ('student', 'club_admin')),
  created_at timestamptz not null default now()
);

create table if not exists public.clubs (
  id text primary key,
  organization_id text unique,
  name text not null,
  organization_categories text[] not null default '{}',
  category_tags text[] not null default '{}',
  membership_type text check (membership_type in ('application', 'open')),
  description text not null default '',
  logo_url text not null default '',
  website text not null default '',
  majors text[] not null default '{}',
  weekly_hours numeric(5,2) check (weekly_hours is null or weekly_hours >= 0),
  selectivity text,
  recruiting_window text not null default '',
  application_details text not null default '',
  updated_at timestamptz not null default now(),
  constraint club_categories_allowed check (organization_categories <@ array['Business & Finance', 'STEM']::text[])
);

create table if not exists public.club_events (
  id uuid primary key default gen_random_uuid(),
  club_id text not null references public.clubs(id) on delete cascade,
  title text not null,
  starts_at timestamptz not null,
  ends_at timestamptz,
  event_type text not null default 'info_session',
  source_url text,
  created_at timestamptz not null default now(),
  constraint event_end_after_start check (ends_at is null or ends_at > starts_at)
);

create table if not exists public.club_admins (
  user_id uuid not null references public.profiles(id) on delete cascade,
  club_id text not null references public.clubs(id) on delete cascade,
  primary key (user_id, club_id)
);

create table if not exists public.saved_clubs (
  user_id uuid not null references public.profiles(id) on delete cascade default auth.uid(),
  club_id text not null references public.clubs(id) on delete cascade,
  note text not null default '',
  created_at timestamptz not null default now(),
  primary key (user_id, club_id)
);

create table if not exists public.club_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade default auth.uid(),
  club_id text not null references public.clubs(id) on delete cascade,
  status text not null default 'interested' check (status in ('interested', 'draft', 'submitted', 'interview', 'accepted', 'rejected', 'withdrawn')),
  note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, club_id)
);

create index if not exists club_events_starts_at_idx on public.club_events (starts_at);
create index if not exists club_events_club_id_idx on public.club_events (club_id);
create index if not exists club_applications_club_id_idx on public.club_applications (club_id);

create or replace function public.create_quad_profile()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, role) values (new.id, new.email, 'student')
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;
drop trigger if exists on_auth_user_created_quad_profile on auth.users;
create trigger on_auth_user_created_quad_profile after insert on auth.users
for each row execute function public.create_quad_profile();

alter table public.profiles enable row level security;
alter table public.clubs enable row level security;
alter table public.club_events enable row level security;
alter table public.club_admins enable row level security;
alter table public.saved_clubs enable row level security;
alter table public.club_applications enable row level security;

create policy "Signed-in users can read own profile" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "Assigned club admins can read applicant profiles" on public.profiles for select to authenticated using (
  exists (
    select 1 from public.club_applications ca
    join public.club_admins a on a.club_id = ca.club_id
    where ca.user_id = profiles.id and a.user_id = (select auth.uid())
  )
);
create policy "Users can update own profile without changing role" on public.profiles for update to authenticated
using (id = (select auth.uid())) with check (id = (select auth.uid()) and role = 'student');
create policy "Anyone can read club directory" on public.clubs for select to anon, authenticated using (true);
create policy "Club admins can update assigned clubs" on public.clubs for update to authenticated
using (exists (select 1 from public.club_admins a where a.user_id = (select auth.uid()) and a.club_id = clubs.id))
with check (exists (select 1 from public.club_admins a where a.user_id = (select auth.uid()) and a.club_id = clubs.id));

create policy "Anyone can read club events" on public.club_events for select to anon, authenticated using (true);
create policy "Club admins manage assigned events" on public.club_events for all to authenticated
using (exists (select 1 from public.club_admins a where a.user_id = (select auth.uid()) and a.club_id = club_events.club_id))
with check (exists (select 1 from public.club_admins a where a.user_id = (select auth.uid()) and a.club_id = club_events.club_id));

create policy "Users can read own club admin assignments" on public.club_admins for select to authenticated using (user_id = (select auth.uid()));
create policy "Users can read own saved clubs" on public.saved_clubs for select to authenticated using (user_id = (select auth.uid()));
create policy "Users can save clubs to own list" on public.saved_clubs for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Users can update own saved club notes" on public.saved_clubs for update to authenticated
using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Users can remove own saved clubs" on public.saved_clubs for delete to authenticated using (user_id = (select auth.uid()));

create policy "Students and club admins can read applications" on public.club_applications for select to authenticated using (
  user_id = (select auth.uid()) or exists (
    select 1 from public.club_admins a where a.user_id = (select auth.uid()) and a.club_id = club_applications.club_id
  ));
create policy "Students can create own applications" on public.club_applications for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Students can update own applications" on public.club_applications for update to authenticated
using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Club admins can update assigned application status" on public.club_applications for update to authenticated
using (exists (select 1 from public.club_admins a where a.user_id = (select auth.uid()) and a.club_id = club_applications.club_id))
with check (exists (select 1 from public.club_admins a where a.user_id = (select auth.uid()) and a.club_id = club_applications.club_id));
create policy "Students can delete own applications" on public.club_applications for delete to authenticated using (user_id = (select auth.uid()));

-- Activate this as the BEFORE_USER_CREATED Auth Hook in Supabase Dashboard.
create or replace function public.enforce_quad_ucla_email(event jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare user_email text := lower(coalesce(event -> 'user' ->> 'email', ''));
begin
  if user_email !~ '^[^@]+@g\.ucla\.edu$' then
    return jsonb_build_object('error', jsonb_build_object('http_code', 400, 'message', 'Sign up with your @g.ucla.edu UCLA email address.'));
  end if;
  return jsonb_build_object('user', event -> 'user');
end;
$$;
revoke all on function public.enforce_quad_ucla_email(jsonb) from public, anon, authenticated;
grant execute on function public.enforce_quad_ucla_email(jsonb) to supabase_auth_admin;

grant select on public.clubs, public.club_events to anon, authenticated;
grant select, update on public.profiles to authenticated;
grant select on public.club_admins to authenticated;
grant select, insert, update, delete on public.saved_clubs to authenticated;
grant select, insert, update, delete on public.club_applications to authenticated;
grant select, insert, update, delete on public.club_events to authenticated;
grant update on public.clubs to authenticated;

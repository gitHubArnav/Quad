-- Google Workspace login, reusable student profile, and per-club application workspaces.

alter table public.profiles
  add column if not exists full_name text not null default '',
  add column if not exists graduation_year integer,
  add column if not exists minor text not null default '',
  add column if not exists linkedin_url text not null default '',
  add column if not exists portfolio_url text not null default '',
  add column if not exists resume_path text,
  add column if not exists reusable_answers jsonb not null default '{}'::jsonb;

create or replace function public.create_quad_profile()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''), 'student')
  on conflict (id) do update set email = excluded.email,
    full_name = case when public.profiles.full_name = '' then excluded.full_name else public.profiles.full_name end;
  return new;
end;
$$;

alter table public.clubs
  add column if not exists application_status text check (application_status in ('open', 'opening_soon', 'rolling', 'closed')),
  add column if not exists application_opens_at timestamptz,
  add column if not exists application_deadline timestamptz,
  add column if not exists application_type text not null default '',
  add column if not exists apply_url text not null default '',
  add column if not exists first_year_friendly boolean,
  add column if not exists experience_required boolean,
  add column if not exists last_verified_at date;

alter table public.club_applications drop constraint if exists club_applications_status_check;
update public.club_applications set status = case status
  when 'interested' then 'saved' when 'draft' then 'drafting'
  else status end;
alter table public.club_applications alter column status set default 'saved';
alter table public.club_applications
  add column if not exists submitted_at timestamptz,
  add constraint club_applications_status_check
    check (status in ('saved', 'drafting', 'ready', 'submitted', 'interview', 'accepted', 'rejected', 'withdrawn'));

create table if not exists public.club_application_prompts (
  id uuid primary key default gen_random_uuid(),
  club_id text not null references public.clubs(id) on delete cascade,
  prompt text not null,
  required boolean not null default true,
  max_words integer check (max_words is null or max_words > 0),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.club_application_requirements (
  id uuid primary key default gen_random_uuid(),
  club_id text not null references public.clubs(id) on delete cascade,
  title text not null,
  required boolean not null default false,
  sort_order integer not null default 0,
  unique (club_id, title)
);

create table if not exists public.club_application_answers (
  application_id uuid not null references public.club_applications(id) on delete cascade,
  prompt_id uuid not null references public.club_application_prompts(id) on delete cascade,
  answer text not null default '',
  updated_at timestamptz not null default now(),
  primary key (application_id, prompt_id)
);

create table if not exists public.club_application_checklist (
  application_id uuid not null references public.club_applications(id) on delete cascade,
  requirement_id uuid not null references public.club_application_requirements(id) on delete cascade,
  completed boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (application_id, requirement_id)
);

create table if not exists public.club_application_files (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.club_applications(id) on delete cascade,
  storage_path text not null unique,
  file_name text not null,
  content_type text not null,
  size_bytes bigint not null check (size_bytes > 0 and size_bytes <= 10485760),
  created_at timestamptz not null default now()
);

alter table public.club_application_prompts enable row level security;
alter table public.club_application_requirements enable row level security;
alter table public.club_application_answers enable row level security;
alter table public.club_application_checklist enable row level security;
alter table public.club_application_files enable row level security;

create policy "Anyone can read club application prompts" on public.club_application_prompts
  for select to anon, authenticated using (true);
create policy "Club admins manage prompts for assigned clubs" on public.club_application_prompts
  for all to authenticated
  using (exists (select 1 from public.club_admins a where a.user_id = (select auth.uid()) and a.club_id = club_application_prompts.club_id))
  with check (exists (select 1 from public.club_admins a where a.user_id = (select auth.uid()) and a.club_id = club_application_prompts.club_id));

create policy "Anyone can read club application requirements" on public.club_application_requirements
  for select to anon, authenticated using (true);
create policy "Club admins manage requirements for assigned clubs" on public.club_application_requirements
  for all to authenticated
  using (exists (select 1 from public.club_admins a where a.user_id = (select auth.uid()) and a.club_id = club_application_requirements.club_id))
  with check (exists (select 1 from public.club_admins a where a.user_id = (select auth.uid()) and a.club_id = club_application_requirements.club_id));

create policy "Students and assigned clubs can read application answers" on public.club_application_answers
  for select to authenticated using (
    exists (select 1 from public.club_applications app where app.id = application_id and app.user_id = (select auth.uid()))
    or exists (select 1 from public.club_applications app join public.club_admins a on a.club_id = app.club_id where app.id = application_id and a.user_id = (select auth.uid()))
  );
create policy "Students manage answers on own applications" on public.club_application_answers
  for all to authenticated
  using (exists (select 1 from public.club_applications app where app.id = application_id and app.user_id = (select auth.uid())))
  with check (exists (select 1 from public.club_applications app where app.id = application_id and app.user_id = (select auth.uid())));

create policy "Students manage checklist on own applications" on public.club_application_checklist
  for all to authenticated
  using (exists (select 1 from public.club_applications app where app.id = application_id and app.user_id = (select auth.uid())))
  with check (exists (select 1 from public.club_applications app where app.id = application_id and app.user_id = (select auth.uid())));

create policy "Students and assigned clubs can read application files" on public.club_application_files
  for select to authenticated using (
    exists (select 1 from public.club_applications app where app.id = application_id and app.user_id = (select auth.uid()))
    or exists (select 1 from public.club_applications app join public.club_admins a on a.club_id = app.club_id where app.id = application_id and a.user_id = (select auth.uid()))
  );
create policy "Students manage files on own applications" on public.club_application_files
  for all to authenticated
  using (exists (select 1 from public.club_applications app where app.id = application_id and app.user_id = (select auth.uid())))
  with check (exists (select 1 from public.club_applications app where app.id = application_id and app.user_id = (select auth.uid())));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('quad-application-files', 'quad-application-files', false, 10485760,
  array['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy "Students upload files to their own Quad folder" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'quad-application-files' and (storage.foldername(name))[1] = (select auth.uid())::text
  );
create policy "Students and assigned clubs read application files" on storage.objects
  for select to authenticated using (
    bucket_id = 'quad-application-files' and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or exists (
        select 1 from public.club_applications app
        join public.club_admins a on a.club_id = app.club_id
        where app.id::text = (storage.foldername(name))[2]
          and app.user_id::text = (storage.foldername(name))[1]
          and a.user_id = (select auth.uid())
      )
      or ((storage.foldername(name))[2] = 'profile' and exists (
        select 1 from public.club_applications app
        join public.club_admins a on a.club_id = app.club_id
        where app.user_id::text = (storage.foldername(name))[1]
          and a.user_id = (select auth.uid())
      ))
    )
  );
create policy "Students remove their own Quad files" on storage.objects
  for delete to authenticated using (
    bucket_id = 'quad-application-files' and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- The OAuth provider can authenticate any Google account, so enforce both UCLA domains
-- server-side at signup and again in the app callback for every login.
create or replace function public.enforce_quad_ucla_email(event jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare user_email text := lower(coalesce(event -> 'user' ->> 'email', ''));
begin
  if user_email !~ '^[^@]+@(g\.)?ucla\.edu$' then
    return jsonb_build_object('error', jsonb_build_object('http_code', 400, 'message', 'Sign in with a @g.ucla.edu or @ucla.edu UCLA account.'));
  end if;
  return jsonb_build_object('user', event -> 'user');
end;
$$;
revoke all on function public.enforce_quad_ucla_email(jsonb) from public, anon, authenticated;
grant execute on function public.enforce_quad_ucla_email(jsonb) to supabase_auth_admin;

grant select on public.club_application_prompts, public.club_application_requirements to anon, authenticated;
grant select, insert, update, delete on public.club_application_prompts, public.club_application_requirements to authenticated;
grant select, insert, update, delete on public.club_application_answers, public.club_application_checklist, public.club_application_files to authenticated;

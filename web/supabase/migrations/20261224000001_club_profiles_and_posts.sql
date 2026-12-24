alter table public.clubs
  add column if not exists member_roles text[] not null default '{}',
  add column if not exists focus_areas text[] not null default '{}',
  add column if not exists past_projects jsonb not null default '[]'::jsonb;

create table if not exists public.club_posts (
  id uuid primary key default gen_random_uuid(),
  -- Club ids are UUIDs in the current schema and slugs/text in the legacy
  -- UCLA directory, so store their string representation for both versions.
  club_id text not null,
  title text not null check (char_length(title) between 1 and 120),
  body text not null check (char_length(body) between 1 and 4000),
  image_url text,
  link_url text,
  is_published boolean not null default false,
  published_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists club_posts_published_club_idx
  on public.club_posts (club_id, published_at desc)
  where is_published;

alter table public.club_posts enable row level security;

drop policy if exists "Published club posts are public" on public.club_posts;
create policy "Published club posts are public"
  on public.club_posts for select
  using (is_published);

drop policy if exists "Admins manage club posts" on public.club_posts;
create policy "Admins manage club posts"
  on public.club_posts for all
  using (public.is_admin())
  with check (public.is_admin());

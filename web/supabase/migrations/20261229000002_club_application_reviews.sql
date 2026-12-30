-- Private officer review notes, rubric ratings, and stage-change attribution.
alter table public.club_applications
  add column if not exists review_status_updated_at timestamptz,
  add column if not exists review_status_updated_by uuid references auth.users(id) on delete set null;

create table if not exists public.club_application_reviews (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.club_applications(id) on delete cascade,
  officer_id uuid not null references auth.users(id) on delete cascade,
  notes text not null default '' check (char_length(notes) <= 5000),
  rating smallint check (rating is null or rating between 1 and 5),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (application_id, officer_id)
);

create index if not exists club_application_reviews_application_idx
  on public.club_application_reviews (application_id);

alter table public.club_application_reviews enable row level security;

-- RLS controls which assigned officers can see or change reviews; authenticated
-- users also need SQL privileges for those policies to be evaluated.
grant select, insert, update, delete on public.club_application_reviews to authenticated;

drop policy if exists "club officers read review records" on public.club_application_reviews;
create policy "club officers read review records" on public.club_application_reviews
  for select to authenticated using (
    exists (
      select 1 from public.club_applications a
      join public.club_admins ca on ca.club_id = a.club_id
      where a.id = club_application_reviews.application_id and ca.user_id = auth.uid()
    )
    or public.is_admin()
  );

drop policy if exists "club officers add own review" on public.club_application_reviews;
create policy "club officers add own review" on public.club_application_reviews
  for insert to authenticated with check (
    officer_id = auth.uid() and (
      exists (
        select 1 from public.club_applications a
        join public.club_admins ca on ca.club_id = a.club_id
        where a.id = club_application_reviews.application_id and ca.user_id = auth.uid()
      )
      or public.is_admin()
    )
  );

drop policy if exists "club officers update own review" on public.club_application_reviews;
create policy "club officers update own review" on public.club_application_reviews
  for update to authenticated
  using (officer_id = auth.uid() and (
    exists (
      select 1 from public.club_applications a
      join public.club_admins ca on ca.club_id = a.club_id
      where a.id = club_application_reviews.application_id and ca.user_id = auth.uid()
    )
    or public.is_admin()
  ))
  with check (officer_id = auth.uid() and (
    exists (
      select 1 from public.club_applications a
      join public.club_admins ca on ca.club_id = a.club_id
      where a.id = club_application_reviews.application_id and ca.user_id = auth.uid()
    )
    or public.is_admin()
  ));

drop policy if exists "club officers delete own review" on public.club_application_reviews;
create policy "club officers delete own review" on public.club_application_reviews
  for delete to authenticated using (officer_id = auth.uid() and (
    exists (
      select 1 from public.club_applications a
      join public.club_admins ca on ca.club_id = a.club_id
      where a.id = club_application_reviews.application_id and ca.user_id = auth.uid()
    )
    or public.is_admin()
  ));

drop policy if exists "club officers read co-officer names" on public.profiles;
create policy "club officers read co-officer names" on public.profiles
  for select to authenticated using (
    public.is_admin() or exists (
      select 1 from public.club_admins mine
      join public.club_admins peer on peer.club_id = mine.club_id
      where mine.user_id = auth.uid() and peer.user_id = profiles.id
    )
  );

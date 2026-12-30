create table if not exists public.club_application_elo_ratings (
  application_id uuid primary key references public.club_applications(id) on delete cascade,
  club_id uuid not null references public.clubs(id) on delete cascade,
  rating integer not null default 1200,
  comparisons integer not null default 0,
  updated_at timestamptz not null default now(),
  constraint club_application_elo_rating_bounds check (rating between 0 and 4000),
  constraint club_application_elo_comparisons_nonnegative check (comparisons >= 0)
);

create index if not exists club_application_elo_club_rank_idx
  on public.club_application_elo_ratings (club_id, rating desc, comparisons desc);

create table if not exists public.club_application_elo_matchups (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs(id) on delete cascade,
  left_application_id uuid not null references public.club_applications(id) on delete cascade,
  right_application_id uuid not null references public.club_applications(id) on delete cascade,
  reviewer_id uuid not null references auth.users(id) on delete cascade,
  outcome text not null check (outcome in ('left', 'right', 'tie')),
  created_at timestamptz not null default now(),
  constraint club_application_elo_distinct_applicants check (left_application_id <> right_application_id)
);

create index if not exists club_application_elo_matchups_reviewer_idx
  on public.club_application_elo_matchups (club_id, reviewer_id, created_at desc);

alter table public.club_application_elo_ratings enable row level security;
alter table public.club_application_elo_matchups enable row level security;

drop policy if exists "Club officers read Elo ratings" on public.club_application_elo_ratings;
create policy "Club officers read Elo ratings" on public.club_application_elo_ratings
  for select to authenticated using (exists (
    select 1 from public.club_admins a where a.club_id = club_application_elo_ratings.club_id and a.user_id = auth.uid()
  ));

drop policy if exists "Club officers read Elo matchups" on public.club_application_elo_matchups;
create policy "Club officers read Elo matchups" on public.club_application_elo_matchups
  for select to authenticated using (exists (
    select 1 from public.club_admins a where a.club_id = club_application_elo_matchups.club_id and a.user_id = auth.uid()
  ));

create or replace function public.record_club_application_elo_matchup(
  p_club_id uuid,
  p_left_application_id uuid,
  p_right_application_id uuid,
  p_outcome text
) returns table (
  left_rating integer,
  left_comparisons integer,
  right_rating integer,
  right_comparisons integer,
  k_factor integer
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_club_id uuid;
  v_left_rating integer;
  v_left_comparisons integer;
  v_right_rating integer;
  v_right_comparisons integer;
  v_left_actual numeric;
  v_left_expected numeric;
  v_right_expected numeric;
  v_left_k integer;
  v_right_k integer;
  v_new_left integer;
  v_new_right integer;
begin
  if auth.uid() is null then raise exception 'Sign in to score applications.'; end if;
  if p_outcome not in ('left', 'right', 'tie') then raise exception 'Choose the left applicant, right applicant, or a tie.'; end if;
  if p_left_application_id = p_right_application_id then raise exception 'Choose two different applications.'; end if;

  select a.club_id into v_club_id
  from public.club_applications a
  where a.id = p_left_application_id and a.club_id = p_club_id and a.status = 'submitted' and a.review_status <> 'withdrawn';
  if v_club_id is null then raise exception 'The first application is no longer eligible for scoring.'; end if;
  if not exists (
    select 1 from public.club_applications a
    where a.id = p_right_application_id and a.club_id = v_club_id
      and a.status = 'submitted' and a.review_status <> 'withdrawn'
  ) then raise exception 'Both applications must be active submissions for the same club.'; end if;
  if not exists (select 1 from public.club_admins ca where ca.club_id = v_club_id and ca.user_id = auth.uid()) then
    raise exception 'You are not assigned to score this club.';
  end if;

  insert into public.club_application_elo_ratings (application_id, club_id)
  values (p_left_application_id, v_club_id), (p_right_application_id, v_club_id)
  on conflict (application_id) do nothing;

  perform r.application_id
  from public.club_application_elo_ratings r
  where r.application_id in (p_left_application_id, p_right_application_id)
  order by r.application_id
  for update;

  select r.rating, r.comparisons into v_left_rating, v_left_comparisons
  from public.club_application_elo_ratings r where r.application_id = p_left_application_id;
  select r.rating, r.comparisons into v_right_rating, v_right_comparisons
  from public.club_application_elo_ratings r where r.application_id = p_right_application_id;

  v_left_expected := 1 / (1 + power(10::numeric, (v_right_rating - v_left_rating)::numeric / 400));
  v_right_expected := 1 - v_left_expected;
  v_left_actual := case p_outcome when 'left' then 1 when 'tie' then 0.5 else 0 end;
  v_left_k := case when v_left_comparisons < 12 then 32 else 16 end;
  v_right_k := case when v_right_comparisons < 12 then 32 else 16 end;
  v_new_left := greatest(0, least(4000, round(v_left_rating + v_left_k * (v_left_actual - v_left_expected))::integer));
  v_new_right := greatest(0, least(4000, round(v_right_rating + v_right_k * ((1 - v_left_actual) - v_right_expected))::integer));

  update public.club_application_elo_ratings r
  set rating = v_new_left, comparisons = r.comparisons + 1, updated_at = now()
  where r.application_id = p_left_application_id;
  update public.club_application_elo_ratings r
  set rating = v_new_right, comparisons = r.comparisons + 1, updated_at = now()
  where r.application_id = p_right_application_id;
  insert into public.club_application_elo_matchups (club_id, left_application_id, right_application_id, reviewer_id, outcome)
  values (v_club_id, p_left_application_id, p_right_application_id, auth.uid(), p_outcome);

  return query select v_new_left, v_left_comparisons + 1, v_new_right, v_right_comparisons + 1, greatest(v_left_k, v_right_k);
end;
$$;

revoke all on function public.record_club_application_elo_matchup(uuid, uuid, uuid, text) from public;
grant execute on function public.record_club_application_elo_matchup(uuid, uuid, uuid, text) to authenticated;

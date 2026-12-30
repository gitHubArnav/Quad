-- Allow assigned officers to read the shared Elo state. Row-level policies in
-- the original Elo migration continue to restrict reads to their own clubs.
grant select on public.club_application_elo_ratings to authenticated;
grant select on public.club_application_elo_matchups to authenticated;

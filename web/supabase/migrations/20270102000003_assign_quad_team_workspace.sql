-- Keep the Quad Team sample club in the normal officer workspace so the team
-- can exercise the same dashboard, applications, scheduling, scoring, and posts
-- flows available to any club officer.
insert into public.club_admins (club_id, user_id)
select club.id, profile.id
from public.clubs club
join public.profiles profile
  on lower(trim(profile.email)) = 'quad.ucla@gmail.com'
where lower(trim(club.name)) = 'quad team'
  and not exists (
    select 1
    from public.club_admins assignment
    where assignment.club_id = club.id
      and assignment.user_id = profile.id
  );

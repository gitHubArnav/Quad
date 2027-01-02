-- Clear the three visible Quad Team test submissions so each account can apply again.
with target as (
  select a.id as application_id, a.user_id, a.club_id
  from public.club_applications a
  join public.profiles p on p.id = a.user_id
  join public.clubs c on c.id::text = a.club_id::text
  where lower(trim(p.email)) in (
      'agastyapoddar@gmail.com',
      'krishiv10@g.ucla.edu',
      'mailarnavtiwari@gmail.com'
    )
    and lower(trim(c.name)) = 'quad team'
), removed_applications as (
  delete from public.club_applications a
  using target t
  where a.id = t.application_id
  returning a.user_id, a.club_id
)
delete from public.tracker_entries te
using removed_applications removed
where te.user_id = removed.user_id
  and te.club_id::text = removed.club_id::text;

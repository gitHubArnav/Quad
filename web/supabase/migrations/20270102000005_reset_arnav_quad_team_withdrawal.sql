-- Clear only Arnav Tiwari's withdrawn Quad Team test submission so he can
-- submit a fresh application through the portal.
with target as (
  select a.id as application_id, a.user_id, a.club_id
  from public.club_applications a
  join public.profiles p on p.id = a.user_id
  join public.clubs c on c.id::text = a.club_id::text
  where lower(trim(p.email)) = 'arnavtiwari@g.ucla.edu'
    and lower(trim(c.name)) = 'quad team'
    and a.status = 'submitted'
    and a.review_status = 'withdrawn'
), removed_applications as (
  delete from public.club_applications a
  using target t
  where a.id = t.application_id
  returning a.user_id, a.club_id
)
delete from public.tracker_entries te
using removed_applications removed
where te.user_id = removed.user_id
  and te.club_id::text = removed.club_id::text
  and te.pipeline::text = 'application'
  and te.result_outcome::text = 'withdrawn';

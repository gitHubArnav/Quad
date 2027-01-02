-- Quad Team stays in Explore while the team tests applicant flows.
update public.clubs
set is_listed = true
where name = 'Quad Team';

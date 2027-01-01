-- Remove permissive policies retained under legacy production names. Without
-- these drops, PostgreSQL ORs them with the scoped officer policies above.
drop policy if exists "Students and club admins can read applications" on public.club_applications;
drop policy if exists "Club admins can update assigned application status" on public.club_applications;
drop policy if exists "Students and assigned clubs can read application answers" on public.club_application_answers;
drop policy if exists "Students and assigned clubs can read application files" on public.club_application_files;
drop policy if exists "Assigned club admins can read applicant profiles" on public.profiles;

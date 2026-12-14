-- Keep the application lifecycle values consistent with the portal actions.
-- Recruitment decisions live in review_status; status only represents whether
-- the applicant still has a draft or has submitted it.
alter table public.club_applications
  drop constraint if exists club_applications_status_check;

alter table public.club_applications
  add constraint club_applications_status_check
  check (status in ('draft', 'submitted')) not valid;

-- Applicants may remove their own drafts from the Applicant Portal.
-- Submitted applications remain protected and cannot be deleted by applicants.
drop policy if exists "applicants delete their own drafts" on public.club_applications;
create policy "applicants delete their own drafts" on public.club_applications
  for delete to authenticated
  using (user_id = auth.uid() and status = 'draft');

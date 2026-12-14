-- Club data is maintained by Quad admins. Applicants cannot submit club detail suggestions.

drop policy if exists "club_suggestions insert own" on public.club_suggestions;
drop policy if exists "club admins insert suggestions" on public.club_suggestions;

create policy "club admins insert suggestions" on public.club_suggestions
  for insert to authenticated
  with check (public.is_admin() and user_id = auth.uid());

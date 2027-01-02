-- Let assigned club officers remove tracks without leaving stale application selections.
-- Track-specific questions are retained and become available to all tracks via ON DELETE SET NULL.
create or replace function public.delete_club_recruitment_track(p_club_id text, p_track_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not exists (
    select 1
    from public.club_admins ca
    where ca.club_id::text = p_club_id
      and ca.user_id = auth.uid()
  ) then
    raise exception 'Club officer access required';
  end if;

  if not exists (
    select 1
    from public.club_recruitment_tracks t
    where t.id = p_track_id and t.club_id = p_club_id
  ) then
    return false;
  end if;

  update public.club_applications a
  set track_ids = array_remove(a.track_ids, p_track_id)
  where a.club_id::text = p_club_id
    and p_track_id = any(a.track_ids);

  delete from public.club_recruitment_tracks t
  where t.id = p_track_id and t.club_id = p_club_id;

  return found;
end;
$$;

revoke all on function public.delete_club_recruitment_track(text, uuid) from public, anon;
grant execute on function public.delete_club_recruitment_track(text, uuid) to authenticated;

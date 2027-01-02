-- Allow assigned club officers to change only their club's application override.
create or replace function public.set_club_application_open_override(p_club_id text, p_open boolean)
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

  update public.clubs
  set applications_open_override = p_open
  where id::text = p_club_id;

  return found;
end;
$$;

revoke all on function public.set_club_application_open_override(text, boolean) from public, anon;
grant execute on function public.set_club_application_open_override(text, boolean) to authenticated;

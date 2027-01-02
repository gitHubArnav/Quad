-- Allow a verified email to activate its own pending club invite without
-- exposing the private invite table to anonymous or ordinary authenticated reads.
create or replace function public.accept_club_login_access()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_email text := lower(btrim(coalesce(auth.jwt() ->> 'email', '')));
  v_has_invite boolean;
  v_is_admin boolean;
begin
  if v_user_id is null or v_email = '' then
    return false;
  end if;

  select exists (
    select 1 from public.profiles p where p.id = v_user_id and p.role = 'admin'
  ) into v_is_admin;
  if v_is_admin then
    return true;
  end if;

  select exists (
    select 1 from public.club_officer_invites i where i.email = v_email
  ) into v_has_invite;

  if v_has_invite then
    insert into public.club_admins (club_id, user_id)
    select i.club_id::uuid, v_user_id
    from public.club_officer_invites i
    where i.email = v_email
    on conflict (club_id, user_id) do nothing;

    delete from public.club_officer_invites where email = v_email;
  end if;

  return exists (
    select 1 from public.club_admins ca where ca.user_id = v_user_id
  );
end;
$$;

revoke all on function public.accept_club_login_access() from public, anon;
grant execute on function public.accept_club_login_access() to authenticated;

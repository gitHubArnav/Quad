-- Provide officer management from the authenticated club session without service-role lookups.
create or replace function public.get_club_officer_access(p_club_ids text[])
returns table(club_id text, user_id uuid, email text, display_name text, is_invite boolean)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in to continue';
  end if;
  if exists (select 1 from unnest(coalesce(p_club_ids, '{}'::text[])) requested(club_id)
    where not exists (select 1 from public.club_admins ca where ca.club_id::text = requested.club_id and ca.user_id = auth.uid())
      and not exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')) then
    raise exception 'Club officer access required';
  end if;

  return query
  select ca.club_id::text, ca.user_id, p.email::text, p.display_name::text, false
  from public.club_admins ca
  left join public.profiles p on p.id = ca.user_id
  where ca.club_id::text = any(coalesce(p_club_ids, '{}'::text[]))
  union all
  select i.club_id, null::uuid, i.email, null::text, true
  from public.club_officer_invites i
  where i.club_id = any(coalesce(p_club_ids, '{}'::text[]));
end;
$$;

create or replace function public.manage_club_officer_access(
  p_club_id text,
  p_action text,
  p_email text default null,
  p_user_id uuid default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_target_user uuid;
  v_officer_count integer;
begin
  if auth.uid() is null then
    raise exception 'Sign in to continue';
  end if;
  if not exists (select 1 from public.club_admins ca where ca.club_id::text = p_club_id and ca.user_id = auth.uid())
     and not exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin') then
    raise exception 'Club officer access required';
  end if;
  if not exists (select 1 from public.clubs c where c.id::text = p_club_id) then
    raise exception 'Club not found';
  end if;

  if p_action = 'add' then
    if v_email = '' or length(v_email) > 320 or v_email !~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
      raise exception 'Enter a valid email address';
    end if;
    select p.id into v_target_user from public.profiles p where lower(p.email) = v_email limit 1;
    if v_target_user is not null then
      insert into public.club_admins (club_id, user_id) values (p_club_id, v_target_user)
      on conflict (club_id, user_id) do nothing;
      delete from public.club_officer_invites where club_id = p_club_id and email = v_email;
      return 'assigned';
    end if;
    insert into public.club_officer_invites (club_id, email, invited_by)
    values (p_club_id, v_email, auth.uid())
    on conflict (club_id, email) do update set invited_by = excluded.invited_by;
    return 'invited';
  elsif p_action = 'remove' then
    if p_user_id is null then raise exception 'Choose an officer to remove'; end if;
    if p_user_id = auth.uid() then raise exception 'You cannot remove your own access here'; end if;
    if not exists (select 1 from public.club_admins ca where ca.club_id::text = p_club_id and ca.user_id = p_user_id) then
      return 'removed';
    end if;
    select count(*) into v_officer_count from public.club_admins ca where ca.club_id::text = p_club_id;
    if v_officer_count <= 1 then raise exception 'Add another officer before removing the last club account'; end if;
    delete from public.club_admins where club_id::text = p_club_id and user_id = p_user_id;
    return 'removed';
  elsif p_action = 'cancel_invite' then
    if v_email = '' then raise exception 'Choose an invite to cancel'; end if;
    delete from public.club_officer_invites where club_id = p_club_id and email = v_email;
    return 'cancelled';
  end if;
  raise exception 'Choose a valid admin access action';
end;
$$;

revoke all on function public.get_club_officer_access(text[]) from public, anon;
revoke all on function public.manage_club_officer_access(text, text, text, uuid) from public, anon;
grant execute on function public.get_club_officer_access(text[]) to authenticated;
grant execute on function public.manage_club_officer_access(text, text, text, uuid) to authenticated;

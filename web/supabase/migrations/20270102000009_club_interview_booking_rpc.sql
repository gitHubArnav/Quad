-- Save interview invitations and assignments atomically as the assigned club officer.
create or replace function public.save_club_interview_booking(
  p_club_id text,
  p_application_id uuid,
  p_kind text,
  p_slot_id uuid default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_slot_id uuid;
  v_occupied_application_id uuid;
  v_booking_id uuid;
begin
  if auth.uid() is null or not exists (
    select 1
    from public.club_admins ca
    where ca.club_id::text = p_club_id
      and ca.user_id = auth.uid()
  ) then
    raise exception 'Club officer access required';
  end if;

  if p_kind not in ('coffee_chat', 'interview') then
    raise exception 'Invalid meeting type';
  end if;

  if not exists (
    select 1
    from public.club_applications a
    where a.id = p_application_id
      and a.club_id::text = p_club_id
      and a.status = 'submitted'
  ) then
    raise exception 'Submitted application unavailable';
  end if;

  if p_slot_id is null then
    select b.id into v_booking_id
    from public.club_interview_bookings b
    where b.application_id = p_application_id and b.kind = p_kind;

    if v_booking_id is not null and exists (
      select 1 from public.club_interview_bookings b
      where b.id = v_booking_id and b.slot_id is not null
    ) then
      raise exception 'Applicant already assigned a time';
    end if;

    insert into public.club_interview_bookings (application_id, kind, slot_id)
    values (p_application_id, p_kind, null)
    on conflict (application_id, kind) do update set slot_id = null
      where public.club_interview_bookings.slot_id is null
    returning id into v_booking_id;

    if v_booking_id is null then
      raise exception 'Applicant already assigned a time';
    end if;
    return 'invited';
  end if;

  select s.id into v_slot_id
  from public.club_interview_slots s
  where s.id = p_slot_id and s.club_id = p_club_id and s.kind = p_kind
  for update;
  if v_slot_id is null then
    raise exception 'Meeting time unavailable';
  end if;

  select b.application_id into v_occupied_application_id
  from public.club_interview_bookings b
  where b.slot_id = p_slot_id;
  if v_occupied_application_id is not null and v_occupied_application_id <> p_application_id then
    raise exception 'Meeting time already assigned';
  end if;

  insert into public.club_interview_bookings (application_id, kind, slot_id)
  values (p_application_id, p_kind, p_slot_id)
  on conflict (application_id, kind) do update set slot_id = excluded.slot_id;

  return 'assigned';
end;
$$;

revoke all on function public.save_club_interview_booking(text, uuid, text, uuid) from public, anon;
grant execute on function public.save_club_interview_booking(text, uuid, text, uuid) to authenticated;

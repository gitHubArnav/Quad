-- Delete a scheduled club time and clean up linked booking and tracker state.
create or replace function public.delete_club_interview_slot(p_club_id text, p_slot_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_kind text;
  v_booking record;
begin
  if auth.uid() is null or not exists (
    select 1 from public.club_admins a
    where a.club_id::text = p_club_id and a.user_id = auth.uid()
  ) then
    raise exception 'Club officer access required';
  end if;

  select s.kind into v_kind
  from public.club_interview_slots s
  where s.id = p_slot_id and s.club_id = p_club_id
  for update;
  if not found then return false; end if;

  for v_booking in
    select b.id, a.user_id, a.club_id::text as club_id
    from public.club_interview_bookings b
    join public.club_applications a on a.id = b.application_id
    where b.slot_id = p_slot_id
  loop
    delete from public.club_interview_bookings b where b.id = v_booking.id;

    if v_kind = 'coffee_chat' then
      update public.tracker_entries te
      set coffee_chat_at = (
        select min(s.starts_at)
        from public.club_interview_bookings remaining
        join public.club_applications a on a.id = remaining.application_id
        join public.club_interview_slots s on s.id = remaining.slot_id
        where a.user_id = v_booking.user_id
          and a.club_id::text = v_booking.club_id
          and remaining.kind = 'coffee_chat'
      )
      where te.user_id = v_booking.user_id and te.club_id::text = v_booking.club_id;
    else
      update public.tracker_entries te
      set interview_at = (
        select min(s.starts_at)
        from public.club_interview_bookings remaining
        join public.club_applications a on a.id = remaining.application_id
        join public.club_interview_slots s on s.id = remaining.slot_id
        where a.user_id = v_booking.user_id
          and a.club_id::text = v_booking.club_id
          and remaining.kind = 'interview'
      )
      where te.user_id = v_booking.user_id and te.club_id::text = v_booking.club_id;
    end if;
  end loop;

  delete from public.club_interview_slots s where s.id = p_slot_id and s.club_id = p_club_id;
  return found;
end;
$$;

revoke all on function public.delete_club_interview_slot(text, uuid) from public, anon;
grant execute on function public.delete_club_interview_slot(text, uuid) to authenticated;

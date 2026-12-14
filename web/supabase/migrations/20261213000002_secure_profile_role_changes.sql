-- Prevent authenticated users from changing privileged profile fields.
-- Row-level security scopes profile rows, while column grants limit the fields
-- that a session can update through PostgREST.

revoke update on table public.profiles from public, anon, authenticated;

-- Remove any existing column-level grants for fields that must remain
-- server-managed as well. (Column privileges are independent of table grants.)
revoke update (id, email, role, ics_token, created_at)
  on table public.profiles from public, anon, authenticated;

-- These are the profile fields used by the student profile and onboarding
-- actions. The service_role continues to use its separate server-side access.
grant update (
  display_name,
  year,
  majors,
  minors,
  undeclared,
  interests,
  goals,
  hours_bucket,
  club_type_pref,
  available_days,
  include_grad_clubs,
  auto_add_tracked_events,
  google_include_reminders,
  email_reminders,
  daily_digest,
  preferences,
  onboarding_step,
  onboarding_completed_at
)
on table public.profiles to authenticated;

-- Do not use current_user here: this trigger is SECURITY DEFINER, so
-- current_user is the function owner instead of the request's role. auth.uid()
-- remains the requesting user's identity inside the trigger.
create or replace function public.protect_profile_columns() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.role is distinct from old.role
    and auth.uid() is not null
    and not public.is_admin() then
    raise exception 'role cannot be changed';
  end if;

  if new.email is distinct from old.email
    and auth.uid() is not null
    and not public.is_admin() then
    raise exception 'email cannot be changed here';
  end if;

  return new;
end $$;

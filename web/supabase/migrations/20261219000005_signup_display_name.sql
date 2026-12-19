-- Capture the name supplied during account creation before profile onboarding begins.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  local_part text := split_part(new.email, '@', 1);
  first_token text := regexp_replace(split_part(regexp_replace(local_part, '[._-]+', ' ', 'g'), ' ', 1), '[0-9]+', '', 'g');
  supplied_name text := nullif(left(trim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), 60), '');
  parsed text := nullif(initcap(first_token), '');
begin
  insert into public.profiles (id, email, display_name, role)
  values (new.id, new.email, coalesce(supplied_name, parsed), 'student')
  on conflict (id) do nothing;
  return new;
end $$;

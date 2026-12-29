-- Allow signed-in users to save their avatar URL on their own profile row.
-- The existing profiles RLS policy still limits which rows they can update.
revoke update (avatar_url) on table public.profiles from public, anon;
grant update (avatar_url) on table public.profiles to authenticated;

-- Outreach tracker imported from Outreach Tracker.xlsx.
-- Kept separate from user-owned application tracker data.
create table if not exists public.outreach_contacts (
  id uuid primary key default gen_random_uuid(),
  club_name text not null unique,
  tier text not null,
  wave text not null,
  warm_connection text,
  category text not null,
  club_email_sole text,
  officer_name text,
  officer_role text,
  officer_contact text,
  channel text,
  date_sent date,
  follow_up_date date,
  status text not null default 'Not contacted',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists outreach_contacts_wave_idx on public.outreach_contacts (wave);
create index if not exists outreach_contacts_status_idx on public.outreach_contacts (status);

alter table public.outreach_contacts enable row level security;

create or replace function public.is_outreach_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;
revoke all on function public.is_outreach_admin() from public;
grant execute on function public.is_outreach_admin() to authenticated;
grant select, insert, update, delete on public.outreach_contacts to authenticated;

drop policy if exists outreach_contacts_admin_only on public.outreach_contacts;
create policy outreach_contacts_admin_only on public.outreach_contacts
  for all to authenticated
  using (public.is_outreach_admin())
  with check (public.is_outreach_admin());

create or replace function public.set_outreach_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at = now(); return new; end $$;
drop trigger if exists outreach_contacts_updated_at on public.outreach_contacts;
create trigger outreach_contacts_updated_at
  before update on public.outreach_contacts
  for each row execute function public.set_outreach_updated_at();

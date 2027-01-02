-- Let assigned club officers temporarily open or close their application window.
-- NULL keeps recruitment availability driven by the club's cycle dates.
alter table public.clubs
  add column if not exists applications_open_override boolean;

comment on column public.clubs.applications_open_override is
  'Optional manual application availability override: true=open, false=closed, null=follow recruitment cycle dates.';

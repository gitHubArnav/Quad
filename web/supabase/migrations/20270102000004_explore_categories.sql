-- Add flexible Explore categories separately from the legacy UCLA category columns.
-- Clubs may belong to several business categories; affinity tags remain in category_tags.
alter table public.clubs
  add column if not exists explore_categories text[] not null default '{}';

update public.clubs as c
set explore_categories = array_remove(array[
  case when hints like '%consult%' then 'Consulting' end,
  case when hints ~ 'finance|invest|quant|trading|asset|equity|hedge|capital' then 'Investing & Markets' end,
  case when hints ~ 'venture|(^|[^a-z])vc([^a-z]|$)|entrepreneur|startup' then 'Venture Capital & Entrepreneurship' end,
  case when hints ~ 'sports|entertainment|media|film|healthcare|medical|biotech' then 'Industry-Specific' end,
  case when hints ~ 'business|econom|accounting|marketing' then 'General Business & Econ' end,
  case when hints ~ 'social impact|community service|financial literacy|microfinance|service|nonprofit|sustainab' then 'Social Impact & Financial Literacy' end
]::text[], null)
from (
  select id, lower(coalesce(name, '') || ' ' || coalesce(array_to_string(organization_categories, ' '), '') || ' ' || coalesce(array_to_string(category_tags, ' '), '')) as hints
  from public.clubs
) as source
where source.id = c.id;

update public.clubs
set explore_categories = array['General Business & Econ']
where cardinality(explore_categories) = 0;

-- Current onboarding categories include a primary category plus optional additions.
update public.clubs
set explore_categories = array['Consulting', 'Investing & Markets', 'Venture Capital & Entrepreneurship', 'General Business & Econ', 'Social Impact & Financial Literacy']
where lower(name) = 'bruin microfinance';
update public.clubs
set explore_categories = array['Consulting', 'General Business & Econ', 'Social Impact & Financial Literacy']
where lower(name) = '180 degrees consulting';
update public.clubs
set explore_categories = array['General Business & Econ', 'Venture Capital & Entrepreneurship']
where lower(name) = 'ascend at ucla';

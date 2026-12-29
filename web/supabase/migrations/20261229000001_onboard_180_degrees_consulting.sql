-- Publish 180 Degrees Consulting at UCLA using the club's onboarding response.
-- The administrative point of contact is intentionally excluded from public fields.
with club as (
  insert into public.clubs (
    sole_id,
    sole_verified,
    name,
    slug,
    is_listed,
    category,
    tags,
    member_type,
    contact_email,
    short_description,
    about,
    activities,
    member_roles,
    focus_areas,
    logo_url,
    website_url,
    instagram_url,
    selectivity,
    majors
  ) values (
    3983,
    true,
    '180 Degrees Consulting',
    '180-degrees-consulting',
    true,
    'Consulting',
    array['consulting', 'business', 'service'],
    'undergraduate',
    'ucla@180dc.org',
    'Student consultants help nonprofits and social enterprises solve strategic challenges while building practical consulting skills.',
    concat_ws(E'\n\n',
      '180 Degrees Consulting (180DC) is the world''s largest volunteer consultancy, with more than 150 branches worldwide. It provides high-quality, innovative services to socially conscious organizations and helps them develop practical, sustainable solutions.',
      'At UCLA, 180DC brings students together with social impact organizations in Los Angeles and beyond to address important challenges at the intersection of business and social impact. Members develop professional consulting skills while helping partner organizations strengthen their impact.',
      'The UCLA branch was named Best Overall Branch in the Americas at the 180DC Global Awards in 2023, 2024, and 2025. It was also named Most Innovative Branch in the Americas in 2021, and received the regional Best Consulting Project award in 2020 and Global Sustainability Award in 2025.',
      'Founded in 2014, the organization reports approximately 85 active members. Its brand colors are green, white, and black. Recruitment takes place in Fall and Winter. No major, GPA, or additional eligibility requirements were reported. Winter 2027 recruitment is for general members.'
    ),
    array[
      'Provide strategic consulting services to nonprofits and social enterprises.',
      'Develop practical and sustainable solutions for social impact organizations.',
      'Build professional consulting skills through client projects and member development.'
    ],
    array['Newbie (new member)', 'Consultant', 'Project manager', 'Board position', 'Project advisor', 'Alumni'],
    array['Internal Events', 'External Events', 'Client Sourcing', 'Professional Development', 'Finance', 'Marketing', 'Consulting Connect', 'Project Advisor'],
    '/clubs/180-degrees-consulting.png',
    'https://www.ucla180dc.org/',
    'https://www.instagram.com/ucla180dc/',
    'application',
    array[]::text[]
  )
  on conflict (slug) do update set
    sole_verified = excluded.sole_verified,
    name = excluded.name,
    is_listed = excluded.is_listed,
    category = excluded.category,
    tags = excluded.tags,
    member_type = excluded.member_type,
    contact_email = excluded.contact_email,
    short_description = excluded.short_description,
    about = excluded.about,
    activities = excluded.activities,
    member_roles = excluded.member_roles,
    focus_areas = excluded.focus_areas,
    logo_url = excluded.logo_url,
    website_url = excluded.website_url,
    instagram_url = excluded.instagram_url,
    selectivity = excluded.selectivity,
    majors = excluded.majors,
    updated_at = now()
  returning id
), cycle as (
  insert into public.recruitment_cycles (
    club_id,
    term,
    year,
    opens_at,
    deadline_at,
    apply_url,
    has_info_session,
    has_coffee_chats,
    has_interviews,
    requirements
  )
  select
    id,
    'winter',
    2027,
    '2027-01-03 00:00:00-08'::timestamptz,
    '2027-01-08 23:59:00-08'::timestamptz,
    'https://www.instagram.com/ucla180dc/',
    true,
    true,
    true,
    array[]::text[]
  from club
  on conflict (club_id, term, year) do update set
    opens_at = excluded.opens_at,
    deadline_at = excluded.deadline_at,
    apply_url = excluded.apply_url,
    has_info_session = excluded.has_info_session,
    has_coffee_chats = excluded.has_coffee_chats,
    has_interviews = excluded.has_interviews,
    requirements = excluded.requirements,
    updated_at = now()
  returning id, club_id
)
insert into public.club_events (club_id, cycle_id, type, title, starts_at, ends_at, all_day, location, description, is_public)
select cycle.club_id, cycle.id, event.type, event.title, event.starts_at, event.ends_at, event.all_day, event.location, event.description, true
from cycle
cross join (values
  ('recruitment_event'::public.club_event_type, '180DC Winter Coffee Chats', '2027-01-04 00:00:00-08'::timestamptz, '2027-01-09 00:00:00-08'::timestamptz, true, null::text, 'January 4–8. Sign-up link is in the 180DC Instagram bio.'),
  ('info_session'::public.club_event_type, '180DC Winter Info Session', '2027-01-06 18:30:00-08'::timestamptz, '2027-01-06 20:00:00-08'::timestamptz, false, 'Location TBD', null::text),
  ('recruitment_event'::public.club_event_type, 'Resume & Casing Workshop', '2027-01-07 18:00:00-08'::timestamptz, '2027-01-07 19:30:00-08'::timestamptz, false, 'Zoom', null::text),
  ('recruitment_event'::public.club_event_type, '180 Mixer at Sharetea Westwood', '2027-01-08 14:00:00-08'::timestamptz, '2027-01-08 17:00:00-08'::timestamptz, false, 'Sharetea Westwood', null::text),
  ('deadline'::public.club_event_type, 'Winter 2027 applications due', '2027-01-08 23:59:00-08'::timestamptz, null::timestamptz, false, null::text, 'Application deadline: 11:59 PM Pacific.'),
  ('coffee_chat'::public.club_event_type, 'Invite-only coffee chats', '2027-01-12 17:00:00-08'::timestamptz, '2027-01-12 19:00:00-08'::timestamptz, false, null::text, 'Invite only.'),
  ('interview'::public.club_event_type, 'Final interviews', '2027-01-15 00:00:00-08'::timestamptz, '2027-01-17 00:00:00-08'::timestamptz, true, null::text, 'Final interviews are scheduled for January 15–16. Invite only; times were not provided.')
) as event(type, title, starts_at, ends_at, all_day, location, description)
where not exists (
  select 1
  from public.club_events existing
  where existing.club_id = cycle.club_id
    and existing.title = event.title
    and existing.starts_at = event.starts_at
);

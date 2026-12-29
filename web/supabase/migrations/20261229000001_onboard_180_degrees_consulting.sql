-- Publish 180 Degrees Consulting using the legacy clubs table currently used
-- by production. The administrative point of contact is intentionally omitted.
do $$
declare
  v_club_id text;
  v_cycle_id uuid;
begin
  select id into v_club_id
  from public.clubs
  where sole_id = 3983 or slug = '180-degrees-consulting'
  order by (slug = '180-degrees-consulting') desc
  limit 1;

  if v_club_id is null then
    raise exception '180 Degrees Consulting (SOLE ID 3983) was not found in public.clubs';
  end if;

  update public.clubs
  set
    name = '180 Degrees Consulting',
    slug = '180-degrees-consulting',
    -- The legacy database restricts organization_categories to its UCLA
    -- directory taxonomy; preserve that allowed category and add consulting
    -- as a category tag for Quad's directory classification.
    organization_categories = array['Business & Finance'],
    category_tags = array['Consulting', 'Business', 'Service'],
    membership_type = 'application',
    description = '180 Degrees Consulting at UCLA is a branch of the world’s largest student-led consultancy, providing strategic consulting services to nonprofits and social enterprises while helping students build professional consulting skills.',
    logo_url = '/clubs/180-degrees-consulting.png',
    website = 'https://www.ucla180dc.org/',
    majors = array[]::text[],
    selectivity = 'application',
    recruiting_window = 'Fall, Winter',
    application_details = 'Winter 2027 recruitment is for General Members. No major, GPA, or additional eligibility requirements were reported. Winter recruitment schedule: applications open January 3; coffee chats January 4–8 (sign-up link in Instagram bio); info session January 6, 6:30–8:00 PM Pacific, location TBD; Resume & Casing Workshop January 7, 6:00–7:30 PM Pacific on Zoom; mixer January 8, 2:00–5:00 PM Pacific at Sharetea Westwood; applications due January 8 at 11:59 PM Pacific; invite-only coffee chats January 12, 5:00–7:00 PM Pacific; invite-only final interviews January 15–16. Required application materials were not provided.',
    application_status = 'open',
    application_opens_at = '2027-01-03 00:00:00-08'::timestamptz,
    application_deadline = '2027-01-08 23:59:00-08'::timestamptz,
    application_type = 'external',
    apply_url = 'https://www.instagram.com/ucla180dc/',
    first_year_friendly = true,
    experience_required = false,
    sole_verified = true,
    sole_category_1 = 'Business',
    sole_category_2 = 'Service',
    member_type = 'undergraduate',
    contact_email = 'ucla@180dc.org',
    short_description = 'Student consultants help nonprofits and social enterprises solve strategic challenges while building practical consulting skills.',
    about = concat_ws(E'\n\n',
      '180 Degrees Consulting (180DC) is the world’s largest volunteer consultancy, with more than 150 branches worldwide. It provides high-quality, innovative services to socially conscious organizations and helps them develop practical, sustainable solutions.',
      'At UCLA, 180DC brings students together with social impact organizations in Los Angeles and beyond to address important challenges at the intersection of business and social impact. Members develop professional consulting skills while helping partner organizations strengthen their impact.',
      'The UCLA branch was named Best Overall Branch in the Americas at the 180DC Global Awards in 2023, 2024, and 2025. It was also named Most Innovative Branch in the Americas in 2021, and received the regional Best Consulting Project award in 2020 and Global Sustainability Award in 2025.',
      'Founded in 2014, the organization reports approximately 85 active members. Its brand colors are green, white, and black. Recruitment takes place in Fall and Winter. No major, GPA, or additional eligibility requirements were reported. Winter 2027 recruitment is for general members.'
    ),
    activities = array[
      'Provide strategic consulting services to nonprofits and social enterprises.',
      'Develop practical and sustainable solutions for social impact organizations.',
      'Build professional consulting skills through client projects and member development.'
    ],
    instagram_url = 'https://www.instagram.com/ucla180dc/',
    member_roles = array['Newbie (new member)', 'Consultant', 'Project manager', 'Board position', 'Project advisor', 'Alumni'],
    focus_areas = array['Internal Events', 'External Events', 'Client Sourcing', 'Professional Development', 'Finance', 'Marketing', 'Consulting Connect', 'Project Advisor'],
    is_listed = true,
    last_verified_at = current_date,
    updated_at = now()
  where id = v_club_id;

  insert into public.recruitment_cycles (
    club_id, term, year, opens_at, deadline_at, apply_url,
    has_info_session, has_coffee_chats, has_interviews, requirements
  ) values (
    v_club_id, 'winter', 2027,
    '2027-01-03 00:00:00-08'::timestamptz,
    '2027-01-08 23:59:00-08'::timestamptz,
    'https://www.instagram.com/ucla180dc/', true, true, true, array[]::text[]
  )
  on conflict (club_id, term, year) do update set
    opens_at = excluded.opens_at,
    deadline_at = excluded.deadline_at,
    apply_url = excluded.apply_url,
    has_info_session = excluded.has_info_session,
    has_coffee_chats = excluded.has_coffee_chats,
    has_interviews = excluded.has_interviews,
    requirements = excluded.requirements,
    updated_at = now()
  returning id into v_cycle_id;

  -- Production's legacy event table only supports these seven columns. The
  -- complete schedule and venue notes are also included in application_details.
  insert into public.club_events (club_id, title, starts_at, ends_at, event_type, source_url)
  select v_club_id, e.title, e.starts_at, e.ends_at, e.event_type, 'https://www.instagram.com/ucla180dc/'
  from (values
    ('recruitment_event', '180DC Winter Coffee Chats', '2027-01-04 00:00:00-08'::timestamptz, '2027-01-09 00:00:00-08'::timestamptz),
    ('info_session', '180DC Winter Info Session', '2027-01-06 18:30:00-08'::timestamptz, '2027-01-06 20:00:00-08'::timestamptz),
    ('recruitment_event', 'Resume & Casing Workshop', '2027-01-07 18:00:00-08'::timestamptz, '2027-01-07 19:30:00-08'::timestamptz),
    ('recruitment_event', '180 Mixer at Sharetea Westwood', '2027-01-08 14:00:00-08'::timestamptz, '2027-01-08 17:00:00-08'::timestamptz),
    ('deadline', 'Winter 2027 applications due', '2027-01-08 23:59:00-08'::timestamptz, null::timestamptz),
    ('coffee_chat', 'Invite-only coffee chats', '2027-01-12 17:00:00-08'::timestamptz, '2027-01-12 19:00:00-08'::timestamptz),
    ('interview', 'Final interviews', '2027-01-15 00:00:00-08'::timestamptz, '2027-01-17 00:00:00-08'::timestamptz)
  ) as e(event_type, title, starts_at, ends_at)
  where not exists (
    select 1 from public.club_events existing
    where existing.club_id = v_club_id and existing.title = e.title and existing.starts_at = e.starts_at
  );
end $$;

-- Publish the Bruin Microfinance onboarding listing.
-- Administrative contact details are excluded from the public listing.
do $$
declare
  v_club_id text;
begin
  select id into v_club_id
  from public.clubs
  where sole_id = 5291 or slug = 'bruin-microfinance'
  order by (slug = 'bruin-microfinance') desc
  limit 1;

  if v_club_id is null then
    raise exception 'Bruin Microfinance (SOLE ID 5291) was not found in public.clubs';
  end if;

  update public.clubs set
    name = 'Bruin Microfinance',
    slug = 'bruin-microfinance',
    organization_categories = array['Business & Finance'],
    category_tags = array['Consulting', 'Finance', 'Entrepreneurship', 'Service'],
    membership_type = 'application',
    description = 'Empowering social mobility through microfinance, one consulting and investment project at a time.',
    logo_url = '/clubs/bruin-microfinance.png',
    website = 'https://www.bruinmicrofinance.org/',
    majors = array[]::text[],
    selectivity = 'application',
    recruiting_window = 'Fall, Winter',
    application_details = 'Winter 2027 recruitment is for General Members. Applications open January 3 and close January 10 at 11:59 PM Pacific. Informational coffee chats run January 4–8 and require sign-up. The info session is January 7, location TBD. These events are encouraged and optional. Group interviews January 13 and final interviews January 15–17 are invite-only. Decisions are expected around January 12 and 14 respectively. A resume is required. GPA is evaluated case by case; most members have a 3.5+ GPA.',
    application_status = 'opening_soon',
    application_opens_at = '2027-01-03 00:00:00-08'::timestamptz,
    application_deadline = '2027-01-10 23:59:00-08'::timestamptz,
    application_deadline_at = '2027-01-10 23:59:00-08'::timestamptz,
    application_type = 'internal',
    apply_url = '',
    first_year_friendly = true,
    experience_required = false,
    sole_verified = true,
    sole_category_1 = 'Business',
    sole_category_2 = 'Service',
    member_type = 'undergraduate',
    contact_email = 'bruinmicrofinance@gmail.com',
    short_description = 'A student microfinance institution advancing social mobility through strategy consulting and an investment fund.',
    about = concat_ws(E'\n\n',
      'Bruin Microfinance is a student microfinance institution at UCLA focused on empowering social mobility through financial services.',
      'Its strategy consulting division and investment fund work together on quarterly projects with small businesses and NGOs. Members help borrowers access zero-interest microloans of up to $15,000 through Kiva and provide strategy consulting to support their success.',
      'Founded in 2022, the club reports approximately 40 active members. Recruitment takes place in Fall and Winter, with no major restrictions. New members are typically first- or second-year students, and GPA is evaluated case by case. Director and executive board positions are not open to new members.'
    ),
    activities = array[
      'Provide strategy consulting to small businesses and NGOs.',
      'Help borrowers access zero-interest microloans through Kiva.',
      'Gain hands-on business experience through quarterly projects.'
    ],
    instagram_url = 'https://www.instagram.com/bruinmicrofinance/',
    linkedin_url = 'https://www.linkedin.com/company/bruinmicrofinance/',
    member_roles = array['General Member'],
    focus_areas = array['Microfinance', 'Strategy Consulting', 'Investment', 'Social Impact'],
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
    '2027-01-10 23:59:00-08'::timestamptz,
    null, true, true, true, array['Resume']::text[]
  )
  on conflict (club_id, term, year) do update set
    opens_at = excluded.opens_at,
    deadline_at = excluded.deadline_at,
    apply_url = excluded.apply_url,
    has_info_session = excluded.has_info_session,
    has_coffee_chats = excluded.has_coffee_chats,
    has_interviews = excluded.has_interviews,
    requirements = excluded.requirements,
    updated_at = now();

  insert into public.club_events (club_id, title, starts_at, ends_at, event_type, source_url)
  select v_club_id, e.title, e.starts_at, e.ends_at, e.event_type, 'https://www.bruinmicrofinance.org/'
  from (values
    ('recruitment_event', 'Bruin Microfinance applications open', '2027-01-03 00:00:00-08'::timestamptz, null::timestamptz),
    ('coffee_chat', 'Informational coffee chats (sign-up required)', '2027-01-04 00:00:00-08'::timestamptz, '2027-01-09 00:00:00-08'::timestamptz),
    ('info_session', 'Recruitment info session (location TBD)', '2027-01-07 00:00:00-08'::timestamptz, null::timestamptz),
    ('deadline', 'Winter 2027 applications due', '2027-01-10 23:59:00-08'::timestamptz, null::timestamptz),
    ('interview', 'Group interviews (invite only)', '2027-01-13 00:00:00-08'::timestamptz, null::timestamptz),
    ('interview', 'Final interviews (invite only)', '2027-01-15 00:00:00-08'::timestamptz, '2027-01-18 00:00:00-08'::timestamptz)
  ) as e(event_type, title, starts_at, ends_at)
  where not exists (
    select 1 from public.club_events existing
    where existing.club_id = v_club_id and existing.title = e.title and existing.starts_at = e.starts_at
  );
end $$;

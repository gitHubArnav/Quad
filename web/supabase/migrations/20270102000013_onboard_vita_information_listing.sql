-- Publish VITA at UCLA as an information listing with an external application.
-- Its application form is hosted by VITA, not in Quad's applicant portal.
do $$
declare
  v_club_id text;
begin
  select id into v_club_id
  from public.clubs
  where sole_id = 212 or slug = 'volunteer-income-tax-assistance'
  order by (slug = 'volunteer-income-tax-assistance') desc
  limit 1;

  if v_club_id is null then
    raise exception 'Volunteer Income Tax Assistance (SOLE ID 212) was not found in public.clubs';
  end if;

  update public.clubs set
    name = 'Volunteer Income Tax Assistance',
    slug = 'volunteer-income-tax-assistance',
    organization_categories = array['Business & Finance'],
    category_tags = array['Community Service', 'Social Impact', 'Business', 'Entrepreneurship'],
    membership_type = 'application',
    description = 'VITA at UCLA provides free federal and state income tax filing services to low-to-moderate income, disabled, elderly, and underserved individuals and families in Los Angeles.',
    logo_url = '/clubs/volunteer-income-tax-assistance.png',
    website = 'https://vitaatucla.org/',
    majors = array[]::text[],
    selectivity = 'application',
    recruiting_window = 'Fall, Winter',
    application_details = 'Winter 2027 volunteer applications are hosted on VITA’s external Google Form. The application is due Thursday, January 7, 2027 at 11:59 PM Pacific. An informational session is Wednesday, January 6 from 6:00–7:00 PM Pacific; attendance is encouraged but not required. Results are expected Monday, January 11. Accepted volunteers must attend five Wednesday training sessions from January 13 through February 10 and complete IRS exams. A GPA above 3.0 is recommended, though lower GPAs are still considered. Prior volunteer or client experience is valued; willingness to learn and a community-service spirit are the most important qualities. In Fall, volunteers may apply to become quality reviewers; this requires an overall quiz score above 80%, additional application questions, and training.',
    application_status = 'open',
    application_opens_at = null,
    application_deadline = '2027-01-07 23:59:00-08'::timestamptz,
    application_deadline_at = '2027-01-07 23:59:00-08'::timestamptz,
    application_type = 'external',
    apply_url = 'https://forms.gle/Qrp7HLL2F79wYbG76',
    experience_required = false,
    sole_verified = true,
    sole_category_1 = 'Community Service',
    sole_category_2 = 'Business',
    member_type = 'undergraduate',
    contact_email = 'vita@g.ucla.edu',
    short_description = 'Student volunteers provide free tax preparation and filing support to underserved Los Angeles residents.',
    about = concat_ws(E'\n\n',
      'Volunteer Income Tax Assistance (VITA) at UCLA is a student organization that provides free federal and state income tax filing services to low-to-moderate income, disabled, and elderly individuals in the Los Angeles community.',
      'VITA serves UCLA staff, undergraduate and graduate students, and nearby community members who need tax assistance and education, including non-English-speaking and underserved individuals and families.',
      'Founded in 1987, the organization reports approximately 150 members and recruits volunteers in Fall and Winter. A GPA above 3.0 is recommended, but applicants with lower GPAs are still considered. VITA values prior volunteer and client experience while prioritizing willingness to learn and a spirit of community service.'
    ),
    activities = array[
      'Provide free federal and state income tax filing assistance.',
      'Support elderly, disabled, low-to-moderate income, non-English-speaking, and underserved community members.',
      'Help UCLA students and staff, and residents of nearby communities, access tax assistance and education.'
    ],
    instagram_url = 'https://www.instagram.com/vitaatucla/',
    member_roles = array['Volunteer', 'Quality Reviewer'],
    focus_areas = array['Tax Preparation', 'Community Service', 'Financial Education'],
    brand_colors = array['#173E75', '#FFFFFF']::text[],
    is_listed = true,
    last_verified_at = current_date,
    updated_at = now()
  where id = v_club_id;

  insert into public.recruitment_cycles (
    club_id, term, year, opens_at, deadline_at, decisions_at, apply_url,
    has_info_session, has_coffee_chats, has_interviews, requirements
  ) values (
    v_club_id, 'winter', 2027, null,
    '2027-01-07 23:59:00-08'::timestamptz,
    '2027-01-11 00:00:00-08'::timestamptz,
    'https://forms.gle/Qrp7HLL2F79wYbG76', true, false, false, array[]::text[]
  )
  on conflict (club_id, term, year) do update set
    opens_at = excluded.opens_at,
    deadline_at = excluded.deadline_at,
    decisions_at = excluded.decisions_at,
    apply_url = excluded.apply_url,
    has_info_session = excluded.has_info_session,
    has_coffee_chats = excluded.has_coffee_chats,
    has_interviews = excluded.has_interviews,
    requirements = excluded.requirements,
    updated_at = now();

  insert into public.club_events (club_id, title, starts_at, ends_at, event_type, source_url)
  select v_club_id, e.title, e.starts_at, e.ends_at, e.event_type, 'https://vitaatucla.org/'
  from (values
    ('info_session', 'VITA Winter Volunteer Information Session', '2027-01-06 18:00:00-08'::timestamptz, '2027-01-06 19:00:00-08'::timestamptz),
    ('deadline', 'VITA Winter Volunteer Application Due', '2027-01-07 23:59:00-08'::timestamptz, null::timestamptz),
    ('recruitment_event', 'VITA Winter Volunteer Decisions', '2027-01-11 00:00:00-08'::timestamptz, null::timestamptz)
  ) as e(event_type, title, starts_at, ends_at)
  where not exists (
    select 1 from public.club_events existing
    where existing.club_id = v_club_id and existing.title = e.title and existing.starts_at = e.starts_at
  );
end $$;

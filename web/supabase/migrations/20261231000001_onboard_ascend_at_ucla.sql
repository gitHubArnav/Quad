-- Publish the verified Ascend at UCLA onboarding details on its existing row.
-- Private administrative contact details are intentionally excluded.
do $$
declare
  v_club_id text;
begin
  select id into v_club_id
  from public.clubs
  where sole_id = 6375 or slug = 'ascend-at-ucla'
  order by (slug = 'ascend-at-ucla') desc
  limit 1;

  if v_club_id is null then
    raise exception 'Ascend at UCLA (SOLE ID 6375) was not found in public.clubs';
  end if;

  update public.clubs
  set
    name = 'Ascend at UCLA',
    slug = 'ascend-at-ucla',
    organization_categories = array['Business & Finance'],
    category_tags = array['Business', 'Entrepreneurship', 'Professional Development'],
    membership_type = 'application',
    description = 'Ascend at UCLA prepares students to manage or start a business through hands-on learning, conversations with business leaders, and a close-knit professional community.',
    logo_url = '/clubs/ascend-at-ucla.png',
    website = coalesce(website, ''),
    majors = array[]::text[],
    selectivity = 'application',
    recruiting_window = 'Fall, Winter',
    application_details = 'Recruitment is for General Members. No major, GPA, or additional eligibility requirements were reported. Winter 2027 dates, application prompts, and decision timeline are still being finalized by the club. Resume is optional; a LinkedIn profile is also optional.',
    application_status = 'opening_soon',
    application_opens_at = null,
    application_deadline = null,
    application_type = 'internal',
    apply_url = coalesce(apply_url, ''),
    first_year_friendly = true,
    experience_required = false,
    sole_verified = true,
    sole_category_1 = 'Business',
    sole_category_2 = 'Entrepreneurship',
    member_type = 'undergraduate',
    contact_email = 'ascendatucla@gmail.com',
    short_description = 'A Pan-Asian business leadership community helping students build skills, explore entrepreneurship, and connect with mentors.',
    about = concat_ws(E'\n\n',
      'Ascend at UCLA prepares its members to manage or start a business through hands-on activities across accounting, finance, marketing, operations, human resources, and negotiation, as well as talks with entrepreneurs and specialists.',
      'The UCLA chapter is part of Ascend, a Pan-Asian business leadership community with more than 60,000 members, 45+ student chapters, and 20+ professional chapters. UCLA members have practiced negotiation, delivered live sales pitches, and worked through cases in fashion and microfinance.',
      'The club has hosted business leaders from Deloitte Consulting, Google Cloud, Morgan Stanley, Barclays, Citi, and Lehman Brothers, and has run workshops with McKinsey and UCLA Anderson. Current programming includes student founders, MBA-style cases, company valuation, financial statements, and marketing and operations challenges.',
      'Founded in 2019, Ascend at UCLA reports approximately 25 active members. Recruitment is held in Fall and Winter. The club welcomes all majors and reported no GPA or additional eligibility requirements. Its brand colors are orange and white.'
    ),
    activities = array[
      'Practice accounting, finance, marketing, operations, human resources, and negotiation through hands-on activities.',
      'Learn from entrepreneurs, business specialists, and student founders.',
      'Work through MBA-style cases and real business challenges.',
      'Connect with mentors and professionals through the Ascend community.'
    ],
    instagram_url = 'https://www.instagram.com/ascendatucla/',
    linkedin_url = null,
    member_roles = array['General Member'],
    focus_areas = array['Entrepreneurship', 'Accounting', 'Finance', 'Marketing', 'Operations', 'Human Resources', 'Negotiation', 'Professional Development'],
    is_listed = true,
    last_verified_at = current_date,
    updated_at = now()
  where id = v_club_id;
end $$;

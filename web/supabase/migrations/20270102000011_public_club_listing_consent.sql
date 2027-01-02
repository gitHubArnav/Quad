-- Public club pages and recommendations should only include clubs that have
-- explicitly been onboarded for listing. The older selective-clubs import was
-- a research allowlist, not consent to publish a club on Quad.
update public.clubs
set is_listed = false
where name not in (
  '180 Degrees Consulting',
  'Ascend at UCLA',
  'Bruin Microfinance',
  'Rho Epsilon Iota (REI)'
);

-- Keep the small set with explicit club onboarding/listing records visible.
update public.clubs
set is_listed = true
where name in (
  '180 Degrees Consulting',
  'Ascend at UCLA',
  'Bruin Microfinance',
  'Rho Epsilon Iota (REI)'
);

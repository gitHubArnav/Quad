alter table public.clubs
  add column if not exists brand_colors text[] not null default '{}';

-- Primary brand colors reported in the club onboarding form. Hex values use
-- the submitted club logos where the response named a color but gave no code.
update public.clubs
set brand_colors = array['#7AAE36', '#FFFFFF', '#231F20']::text[], updated_at = now()
where slug = '180-degrees-consulting';

update public.clubs
set brand_colors = array['#FF5E00', '#00BF63', '#FFFFFF']::text[], updated_at = now()
where slug = 'ascend-at-ucla';

update public.clubs
set brand_colors = array['#2AA967', '#FFFFFF']::text[], updated_at = now()
where slug = 'bruin-microfinance';

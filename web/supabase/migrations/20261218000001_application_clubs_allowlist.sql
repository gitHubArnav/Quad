-- Reversible club directory allowlist based on the selective clubs CSV.
-- Keep excluded club rows and dependent user application/tracker data intact.
alter table public.clubs add column if not exists is_listed boolean not null default false;

update public.clubs
set is_listed = (name in (
    '180 Degrees Consulting',
    'AI Safety at UCLA',
    'AWS Cloud Club at UCLA',
    'Art.ificial',
    'Ascend Consulting Group',
    'Ascend at UCLA',
    'Bear Consulting at UCLA',
    'Bruin Algorithmic Traders',
    'Bruin Alpha Investment',
    'Bruin Asset Management',
    'Bruin Auto Club',
    'Bruin Biotech Investing',
    'Bruin Business',
    'Bruin Capital Advisory',
    'Bruin Catalyst Consulting',
    'Bruin Contemporary Business',
    'Bruin Crypto Investment',
    'Bruin Earth Solutions',
    'Bruin Entrepreneurs',
    'Bruin Finance Society',
    'Bruin Financial Literacy',
    'Bruin Formula Racing at UCLA',
    'Bruin Health Consulting',
    'Bruin Hedge Fund',
    'Bruin Machine Learning & Analytics',
    'Bruin Microfinance',
    'Bruin Private Equity',
    'Bruin Quant Traders',
    'Bruin Racing',
    'Bruin Racing Baja SAE',
    'Bruin Real Estate Association',
    'Bruin Reserve Bank',
    'Bruin Software Engineers',
    'Bruin Sports Analytics',
    'Bruin Special Situations',
    'Bruin Sports Business Association',
    'Bruin Strategy Network',
    'Bruin Studio Strategies (BSS@UCLA)',
    'Bruin Supermileage',
    'Bruin Value Investing (BVI)',
    'Bruin Ventures',
    'Bruin Women in Business at UCLA',
    'Bruins for Business Health at UCLA (BBH)',
    'Bruins in Finance and Banking',
    'Clean Consulting',
    'Creative Labs at UCLA',
    'CruX @ UCLA',
    'Cyber',
    'Design Build Fly at UCLA',
    'DevX',
    'Financial Investment and Technology at UCLA',
    'Generational Consulting',
    'Girls Into VC at UCLA',
    'Global Equity Management @ UCLA',
    'Global Research and Consulting Group at UCLA',
    'Hack at UCLA',
    'Illuminate',
    'International Business for Bruins at UCLA',
    'Moneythink at UCLA',
    'Net Impact @ UCLA - Undergraduate',
    'Pacific Consulting Group',
    'Providence Consulting',
    'Quantum Computing Student Association at UCLA',
    'Scholars of Finance',
    'Student Members of the American Chemical Society, UCLA Chapter',
    'The Bruin Group',
    'The Bruin Investment and Trading Group',
    'UConsulting LA',
    'Undergraduate Business Society at UCLA',
    'Undergraduate Economics Society',
    'Undergraduate Mathematics Students Association',
    'VEST at UCLA',
    'Volunteer Income Tax Assistance (VITA)',
    'Volunteer Income Tax Assistance'
));

-- This one selected club is missing from the legacy UCLA import. Add only its
-- supplied name and category when running against that legacy text-ID schema.
do $$ begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'clubs' and column_name = 'id' and data_type = 'text'
  ) and not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'clubs' and column_name = 'slug'
  ) and not exists (
    select 1 from public.clubs where lower(trim(name)) = lower('Bruin Special Situations')
  ) then
    execute $insert$
      insert into public.clubs (id, name, organization_categories, category_tags, selectivity, is_listed)
      values ('bruin-special-situations', 'Bruin Special Situations', ARRAY['Business & Finance'], ARRAY['Finance'], 'application', true)
      on conflict (id) do nothing
    $insert$;
  end if;
end $$;

-- All clubs that remain discoverable are application-based. This column exists
-- only on the full Quad schema; the production legacy import may not have it.
do $$ begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'clubs' and column_name = 'selectivity'
  ) then
    execute 'update public.clubs set selectivity = ''application'' where is_listed';
  end if;
end $$;

-- Stop generating new open-membership tracker entries. Existing user rows are
-- retained, and the application UI treats them as legacy records.
do $$ begin
  if to_regclass('public.tracker_entries') is not null then
    execute 'update public.tracker_entries set pipeline = ''application'' where pipeline::text = ''open''';
  end if;
end $$;

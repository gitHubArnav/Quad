-- The consent migration mistakenly hid every imported club except four.
-- Restore all non-STEM clubs for Explore, including Quad Team for testing, and
-- keep only the engineering/STEM exclusions hidden.
update public.clubs
set is_listed = not (
  name in (
    'AI Safety at UCLA',
    'Art.ificial',
    'AWS Cloud Club at UCLA',
    'Bruin Earth Solutions',
    'Bruin Formula Racing at UCLA',
    'Bruin Machine Learning & Analytics',
    'Bruin Racing',
    'Bruin Racing Baja SAE',
    'Bruin Software Engineers',
    'Bruin Sports Analytics',
    'Bruin Supermileage',
    'Creative Labs at UCLA',
    'CruX @ UCLA',
    'Design Build Fly at UCLA',
    'DevX',
    'Hack at UCLA',
    'Illuminate',
    'Quantum Computing Student Association at UCLA',
    'Student Members of the American Chemical Society, UCLA Chapter',
    'Undergraduate Mathematics Students Association'
  )
  or concat_ws(' ', array_to_string(organization_categories, ' '), array_to_string(category_tags, ' '))
       ~* '(engineering|science[[:space:]]*(&|and)[[:space:]]*math|\mstem\M|technology)'
);

-- Add Rho Epsilon Iota to the public directory using only supplied details.
do $$
declare
  clubs_id_type text;
begin
  select data_type into clubs_id_type
  from information_schema.columns
  where table_schema = 'public' and table_name = 'clubs' and column_name = 'id';

  if clubs_id_type = 'text' then
    -- The connected directory may still use the legacy UCLA club table.
    execute $insert$
      insert into public.clubs (id, name, organization_categories, category_tags, selectivity, is_listed)
      values ('rho-epsilon-iota', 'Rho Epsilon Iota (REI)', ARRAY['Business & Finance'], ARRAY['Finance'], 'application', true)
      on conflict (id) do update set
        name = excluded.name,
        organization_categories = excluded.organization_categories,
        category_tags = excluded.category_tags,
        is_listed = true
    $insert$;
  else
    -- Current Quad schema, with the supplied public contact email.
    insert into public.clubs (name, slug, is_listed, category, tags, member_type, contact_email, sole_verified)
    values ('Rho Epsilon Iota (REI)', 'rho-epsilon-iota', true, 'Finance', ARRAY['finance'], 'undergraduate', 'ucla@rhoepsiloniota.org', false)
    on conflict (slug) do update set
      name = excluded.name,
      is_listed = true,
      category = excluded.category,
      tags = excluded.tags,
      contact_email = excluded.contact_email;
  end if;
end $$;

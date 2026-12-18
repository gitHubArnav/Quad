/**
 * Seeds clubs, majors and legacy slug redirects from supabase/seed/clubs_seed.csv.
 * Run: npm run db:seed  (needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY).
 * Idempotent: upserts by slug. Never invents descriptions, hours, dates or selectivity.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { CATEGORY_TAG, MAJORS, deriveTags } from "../lib/taxonomy";
import { LEGACY_PLACEHOLDER_SLUGS } from "../lib/slug";

function loadEnvFile(path: string) {
  try {
    for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
      const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  } catch {
    // optional
  }
}

/** Minimal RFC 4180 CSV parser (quoted fields, escaped quotes). */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let field = "";
  let row: string[] = [];
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      if (row.some((v) => v !== "")) rows.push(row);
      row = [];
      field = "";
    } else field += ch;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  const [header, ...body] = rows;
  return body.map((r) => Object.fromEntries(header.map((h, i) => [h.trim(), (r[i] ?? "").trim()])));
}

export function mapMemberType(value: string): "undergraduate" | "graduate" | "both" {
  const v = value.replace(/\s+/g, "").toLowerCase();
  if (v === "graduate") return "graduate";
  if (v === "graduate/undergraduate" || v === "undergraduate/graduate") return "both";
  return "undergraduate";
}

async function main() {
  loadEnvFile(join(process.cwd(), ".env.local"));
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.");
    process.exit(1);
  }
  const supabase = createClient(url, key, { auth: { persistSession: false } });

  const rows = parseCsv(readFileSync(join(process.cwd(), "supabase/seed/clubs_seed.csv"), "utf8"));
  const { data: existing, error: existingError } = await supabase.from("clubs").select("id, slug");
  if (existingError) throw existingError;
  const existingSlugs = new Set((existing ?? []).map((c) => c.slug));

  let inserted = 0;
  let updated = 0;
  let skipped = 0;
  const untagged: string[] = [];

  for (const r of rows) {
    if (!r.name || !r.slug) {
      skipped++;
      continue;
    }
    const tags = deriveTags({ name: r.name, category: r.quad_category, sole1: r.sole_category_1, sole2: r.sole_category_2 });
    if (tags.filter((t) => t !== CATEGORY_TAG[r.quad_category]).length === 0) untagged.push(r.name);
    const record = {
      sole_id: r.sole_id ? Number(r.sole_id) : null,
      name: r.name,
      slug: r.slug,
      is_listed: true,
      category: r.quad_category,
      source_list: r.source_list || null,
      sole_category_1: r.sole_category_1 || null,
      sole_category_2: r.sole_category_2 || null,
      member_type: mapMemberType(r.member_type),
      advisor: r.advisor || null,
      contact_email: r.contact_email || null,
      sole_verified: r.sole_verified === "true",
      tags,
    };
    const { error } = await supabase.from("clubs").upsert(record, { onConflict: "slug" });
    if (error) {
      console.error(`Failed ${r.name}: ${error.message}`);
      skipped++;
      continue;
    }
    if (existingSlugs.has(r.slug)) updated++;
    else inserted++;
  }

  const { error: majorsError } = await supabase.from("majors").upsert(
    MAJORS.map((m) => ({ name: m.name, mapped_categories: m.categories, mapped_tags: m.tags })),
    { onConflict: "name" },
  );
  if (majorsError) console.error(`Majors: ${majorsError.message}`);

  // Legacy placeholder ids from the old app: all redirect to /explore (club_id null) by default.
  const { error: redirectError } = await supabase
    .from("club_slug_redirects")
    .upsert(LEGACY_PLACEHOLDER_SLUGS.map((s) => ({ old_slug: s, club_id: null })), { onConflict: "old_slug", ignoreDuplicates: true });
  if (redirectError) console.error(`Redirects: ${redirectError.message}`);

  console.log(`Clubs: ${inserted} inserted, ${updated} updated, ${skipped} skipped (${rows.length} rows in CSV).`);
  console.log(`Majors: ${MAJORS.length} upserted.`);
  if (untagged.length) {
    console.log(`\n${untagged.length} clubs have no tags beyond their category. Review them in /admin/clubs:`);
    for (const n of untagged) console.log(`  - ${n}`);
  }
}

if (process.argv[1]?.endsWith("seed-clubs.ts")) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}

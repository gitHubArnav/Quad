/** Deterministic slug from a club name. Matches every slug in supabase/seed/clubs_seed.csv. */
export function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/@/g, " at ")
    .replace(/&/g, " and ")
    .replace(/['’]/g, "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Returns a slug not in `taken`, appending -2, -3… when needed. */
export function uniqueSlug(name: string, taken: Iterable<string>): string {
  const set = new Set(taken);
  const base = slugify(name) || "club";
  if (!set.has(base)) return base;
  let n = 2;
  while (set.has(`${base}-${n}`)) n += 1;
  return `${base}-${n}`;
}

export const LEGACY_PLACEHOLDER_SLUGS = ["uig", "acm", "consulting", "ewb", "design", "uba"] as const;

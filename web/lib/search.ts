// Normalised substring + token match for client-side club search. No fuzzy-search dependency.
export function normalize(s: string) {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9& ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Normalised substring + token match (no fuzzy-search dependency). Returns a rank, or -1. */
export function matchRank(query: string, fields: string[]): number {
  const q = normalize(query);
  if (!q) return 0;
  const hay = fields.map(normalize);
  const name = hay[0] ?? "";
  if (name.startsWith(q)) return 3;
  if (name.split(" ").some((w) => w.startsWith(q))) return 2;
  const all = hay.join(" ");
  if (all.includes(q)) return 1;
  const tokens = q.split(" ");
  return tokens.every((t) => all.includes(t)) ? 0.5 : -1;
}

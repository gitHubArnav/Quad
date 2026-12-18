import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { slugify, uniqueSlug } from "@/lib/slug";
import { parseCsv, mapMemberType } from "@/scripts/seed-clubs";

describe("slug", () => {
  const rows = parseCsv(readFileSync("supabase/seed/clubs_seed.csv", "utf8"));
  it("seed has the 73 application-based clubs", () => expect(rows).toHaveLength(73));
  it("every seed slug is derived from its name", () => {
    for (const r of rows) expect(slugify(r.name)).toBe(r.slug);
  });
  it("slugs are unique", () => expect(new Set(rows.map((r) => r.slug)).size).toBe(rows.length));
  it("uniqueSlug appends a counter", () => expect(uniqueSlug("Bruin Club", ["bruin-club", "bruin-club-2"])).toBe("bruin-club-3"));
  it("member type mapping", () => {
    expect(mapMemberType("Graduate/Undergraduate")).toBe("both");
    expect(mapMemberType("Graduate")).toBe("graduate");
    expect(mapMemberType("")).toBe("undergraduate");
  });
});

import { getRecruitmentStatus, nextDeadline } from "./recruitment";
import { applicationChannelForClub } from "./application-clubs";
import { MAJOR_BY_NAME } from "./taxonomy";
import type { ClubSummary } from "./types";
import { matchRank } from "./search";

export type ExploreFilters = {
  q: string;
  cat: string;
  major: string;
  interests: string[];
  status: ExploreStatus[];
  mem: string[];
  recruitment: "all" | "listed";
  sort: "match" | "deadline" | "az";
};

export const MEMBER_FILTERS = [
  { key: "undergraduate", label: "Undergraduate" },
  { key: "both", label: "Both" },
] as const;

export type ExploreStatus = "open_now" | "closed";
export const EXPLORE_STATUS_LABELS: Record<ExploreStatus, string> = { open_now: "Open", closed: "Closed" };

export const SORTS = [
  { key: "match", label: "Best match" },
  { key: "deadline", label: "Deadline soonest" },
  { key: "az", label: "A–Z" },
] as const;

export function clubMatchesMajor(club: ClubSummary, major: string): boolean {
  if (club.majors.length) return club.majors.includes(major);
  const m = MAJOR_BY_NAME.get(major);
  if (!m) return false;
  return m.categories.includes(club.category) || club.tags.some((t) => m.tags.includes(t));
}

export function activeFilterCount(f: ExploreFilters): number {
  return (f.major ? 1 : 0) + f.interests.length + f.status.length + f.mem.length + (f.recruitment === "listed" ? 1 : 0);
}

/**
 * Filter + search + sort client-side over the cached index (Part 8.6).
 * `ignore` skips one dimension (used for category chip counts).
 */
export function applyFilters(
  clubs: ClubSummary[],
  f: ExploreFilters,
  ctx: { now: Date; scores: Record<string, number>; excludeGradByDefault: boolean },
  ignore?: "cat",
): ClubSummary[] {
  const out = clubs.filter((c) => {
    if (ignore !== "cat" && f.cat && !(c.categories ?? [c.category]).includes(f.cat)) return false;
    if (f.major && !clubMatchesMajor(c, f.major)) return false;
    if (f.interests.length && !f.interests.some((i) => c.tags.includes(i))) return false;
    if (f.mem.length && !f.mem.includes(c.memberType)) return false;
    if (!f.mem.length && ctx.excludeGradByDefault && c.memberType === "graduate") return false;
    if (f.recruitment === "listed" && applicationChannelForClub(c.name) === "not_listed") return false;
    if (f.status.length) {
      const kind = getRecruitmentStatus(c.cycles, ctx.now, c.applicationsOpenOverride ?? null).kind;
      const status = kind === "opens_soon" ? "closed" : kind;
      if (status === "not_listed" || !f.status.includes(status)) return false;
    }
    if (f.q && matchRank(f.q, [c.name, c.category, ...c.tags, ...c.majors, c.shortDescription ?? ""]) < 0) return false;
    return true;
  });
  const byName = (a: ClubSummary, b: ClubSummary) => a.name.localeCompare(b.name);
  const sorters: Record<ExploreFilters["sort"], (a: ClubSummary, b: ClubSummary) => number> = {
    az: byName,
    match: (a, b) => (ctx.scores[b.id] ?? -99) - (ctx.scores[a.id] ?? -99) || byName(a, b),
    deadline: (a, b) => {
      const ad = nextDeadline(a.cycles, ctx.now);
      const bd = nextDeadline(b.cycles, ctx.now);
      if (!ad && !bd) return byName(a, b);
      if (!ad) return 1;
      if (!bd) return -1;
      return ad.localeCompare(bd) || byName(a, b);
    },
  };
  return out.sort(sorters[f.sort]);
}

const LIST = (v: string | null) => (v ? v.split(",").filter(Boolean) : []);

export function parseFilters(params: URLSearchParams, signedIn: boolean): ExploreFilters {
  const sort = params.get("sort") as ExploreFilters["sort"] | null;
  const validSort = sort && SORTS.some((s) => s.key === sort) && (sort !== "match" || signedIn) ? sort : signedIn ? "match" : "az";
  return {
    q: params.get("q") ?? "",
    cat: params.get("cat") ?? "",
    major: params.get("major") ?? "",
    interests: LIST(params.get("int")),
    status: [...new Set(LIST(params.get("status")).map((s) => s === "opens_soon" ? "closed" : s))].filter((s): s is ExploreStatus => s === "open_now" || s === "closed"),
    mem: LIST(params.get("mem")).filter((s) => MEMBER_FILTERS.some((option) => option.key === s)),
    recruitment: params.get("recruitment") === "listed" ? "listed" : "all",
    sort: validSort,
  };
}

export function serializeFilters(f: ExploreFilters, view: string, signedIn: boolean): string {
  const p = new URLSearchParams();
  if (f.q) p.set("q", f.q);
  if (f.cat) p.set("cat", f.cat);
  if (f.major) p.set("major", f.major);
  if (f.interests.length) p.set("int", f.interests.join(","));
  if (f.status.length) p.set("status", f.status.join(","));
  if (f.mem.length) p.set("mem", f.mem.join(","));
  if (f.recruitment === "listed") p.set("recruitment", "listed");
  if (f.sort !== (signedIn ? "match" : "az")) p.set("sort", f.sort);
  if (view === "grid") p.set("view", "grid");
  return p.toString();
}

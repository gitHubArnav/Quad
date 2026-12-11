import { getRecruitmentStatus, nextDeadline, type RecruitmentStatusKind } from "./recruitment";
import { MAJOR_BY_NAME } from "./taxonomy";
import type { ClubSummary } from "./types";
import { matchRank } from "./search";

export type ExploreFilters = {
  q: string;
  cat: string;
  major: string;
  interests: string[];
  time: string[];
  day: number[];
  status: RecruitmentStatusKind[];
  sel: string[];
  mem: string[];
  grad: boolean;
  sort: "match" | "deadline" | "saved" | "time" | "az";
};

export const TIME_FILTERS = [
  { key: "lt3", label: "Under 3 hrs" },
  { key: "3to5", label: "3–5 hrs" },
  { key: "6to10", label: "6–10 hrs" },
  { key: "10plus", label: "10+ hrs" },
  { key: "unknown", label: "Unknown" },
] as const;

export const SEL_FILTERS = [
  { key: "application", label: "Application" },
  { key: "open", label: "Open membership" },
  { key: "unknown", label: "Not listed" },
] as const;

export const MEMBER_FILTERS = [
  { key: "undergraduate", label: "Undergraduate" },
  { key: "graduate", label: "Graduate" },
  { key: "both", label: "Both" },
] as const;

export const SORTS = [
  { key: "match", label: "Best match" },
  { key: "deadline", label: "Deadline soonest" },
  { key: "saved", label: "Most saved" },
  { key: "time", label: "Least time" },
  { key: "az", label: "A–Z" },
] as const;

/** The old 1–3 / 4–6 / 7+ filter remapped to the onboarding buckets, by commitment midpoint. */
export function timeBucket(club: Pick<ClubSummary, "commitmentMin" | "commitmentMax">): string {
  if (club.commitmentMin === null && club.commitmentMax === null) return "unknown";
  const mid = ((club.commitmentMin ?? club.commitmentMax!) + (club.commitmentMax ?? club.commitmentMin!)) / 2;
  if (mid < 3) return "lt3";
  if (mid <= 5.5) return "3to5";
  if (mid <= 10) return "6to10";
  return "10plus";
}

export function clubMatchesMajor(club: ClubSummary, major: string): boolean {
  if (club.majors.length) return club.majors.includes(major);
  const m = MAJOR_BY_NAME.get(major);
  if (!m) return false;
  return m.categories.includes(club.category) || club.tags.some((t) => m.tags.includes(t));
}

export function activeFilterCount(f: ExploreFilters): number {
  return (f.major ? 1 : 0) + f.interests.length + f.time.length + f.day.length + f.status.length + f.sel.length + f.mem.length + (f.grad ? 1 : 0);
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
    if (ignore !== "cat" && f.cat && c.category !== f.cat) return false;
    if (f.major && !clubMatchesMajor(c, f.major)) return false;
    if (f.interests.length && !f.interests.some((i) => c.tags.includes(i))) return false;
    if (f.time.length && !f.time.includes(timeBucket(c))) return false;
    if (f.day.length && !c.meetingDays.some((d) => f.day.includes(d))) return false;
    if (f.sel.length && !f.sel.includes(c.selectivity)) return false;
    if (f.mem.length && !f.mem.includes(c.memberType)) return false;
    if (!f.mem.length && !f.grad && ctx.excludeGradByDefault && c.memberType === "graduate") return false;
    if (f.status.length && !f.status.includes(getRecruitmentStatus(c, c.cycles, ctx.now).kind)) return false;
    if (f.q && matchRank(f.q, [c.name, c.category, ...c.tags, ...c.majors, c.shortDescription ?? ""]) < 0) return false;
    return true;
  });
  const byName = (a: ClubSummary, b: ClubSummary) => a.name.localeCompare(b.name);
  const sorters: Record<ExploreFilters["sort"], (a: ClubSummary, b: ClubSummary) => number> = {
    az: byName,
    match: (a, b) => (ctx.scores[b.id] ?? -99) - (ctx.scores[a.id] ?? -99) || byName(a, b),
    saved: (a, b) => b.saveCount - a.saveCount || byName(a, b),
    time: (a, b) => {
      const am = a.commitmentMax ?? a.commitmentMin;
      const bm = b.commitmentMax ?? b.commitmentMin;
      if (am === null && bm === null) return byName(a, b);
      if (am === null) return 1;
      if (bm === null) return -1;
      return am - bm || byName(a, b);
    },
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
    time: LIST(params.get("time")),
    day: LIST(params.get("day")).map(Number).filter((n) => n >= 1 && n <= 7),
    status: LIST(params.get("status")) as RecruitmentStatusKind[],
    sel: LIST(params.get("sel")),
    mem: LIST(params.get("mem")),
    grad: params.get("grad") === "1",
    sort: validSort,
  };
}

export function serializeFilters(f: ExploreFilters, view: string, signedIn: boolean): string {
  const p = new URLSearchParams();
  if (f.q) p.set("q", f.q);
  if (f.cat) p.set("cat", f.cat);
  if (f.major) p.set("major", f.major);
  if (f.interests.length) p.set("int", f.interests.join(","));
  if (f.time.length) p.set("time", f.time.join(","));
  if (f.day.length) p.set("day", f.day.join(","));
  if (f.status.length) p.set("status", f.status.join(","));
  if (f.sel.length) p.set("sel", f.sel.join(","));
  if (f.mem.length) p.set("mem", f.mem.join(","));
  if (f.grad) p.set("grad", "1");
  if (f.sort !== (signedIn ? "match" : "az")) p.set("sort", f.sort);
  if (view === "grid") p.set("view", "grid");
  return p.toString();
}

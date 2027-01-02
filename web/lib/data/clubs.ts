import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createClient, createPublicClient } from "@/lib/supabase/server";
import { deriveTags, exploreCategories } from "@/lib/taxonomy";
import { uniqueSlug } from "@/lib/slug";
import { clubDescription } from "@/lib/club-descriptions";
import type { Club, ClubEvent, ClubPost, ClubSummary, CycleSummary, RecruitmentCycle, TrackedClubPost } from "@/lib/types";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

// The connected Supabase project predates the Quad schema. Its clubs table is
// the UCLA organization import (id/name/organization_categories/category_tags),
// so use those columns for the directory until the full schema is migrated.
const LEGACY_DIRECTORY_FIELDS = "id, name, slug, is_listed, organization_categories, category_tags, membership_type";
const DIRECTORY_WITH_BRANDING = `${LEGACY_DIRECTORY_FIELDS}, logo_url, brand_colors, explore_categories, applications_open_override`;
const QUAD_TEAM_DEADLINE = "2027-01-02T07:59:59.000Z";
// The selective clubs source labels these groups as Technology / Engineering / Analytics or Science & Math.
const ENGINEERING_STEM_CLUB_NAMES = new Set([
  "AI Safety at UCLA",
  "Art.ificial",
  "AWS Cloud Club at UCLA",
  "Bruin Earth Solutions",
  "Bruin Formula Racing at UCLA",
  "Bruin Machine Learning & Analytics",
  "Bruin Racing",
  "Bruin Racing Baja SAE",
  "Bruin Software Engineers",
  "Bruin Sports Analytics",
  "Bruin Supermileage",
  "Creative Labs at UCLA",
  "CruX @ UCLA",
  "Design Build Fly at UCLA",
  "DevX",
  "Hack at UCLA",
  "Illuminate",
  "Quantum Computing Student Association at UCLA",
  "Student Members of the American Chemical Society, UCLA Chapter",
  "Undergraduate Mathematics Students Association",
]);

function isEngineeringOrStemClub(row: Row): boolean {
  const sourceCategories = [row.organization_categories, row.category_tags]
    .flatMap((value) => Array.isArray(value) ? value : value == null ? [] : [value]);
  return sourceCategories.some((value) => /engineering|science\s*(?:&|and)\s*math|\bstem\b|technology/i.test(String(value)));
}

function withQuadTeamDeadline<T extends CycleSummary>(clubId: string, cycles: T[], extend: (cycle: CycleSummary) => T): T[] {
  if (clubId !== "quad" || cycles.some((cycle) => cycle.deadlineAt === QUAD_TEAM_DEADLINE)) return cycles;
  return [...cycles, extend({ id: "application-quad", term: "winter", year: 2027, opensAt: null, deadlineAt: QUAD_TEAM_DEADLINE, decisionsAt: null })];
}

function legacyCategory(name: string, organizationCategories: string[], categoryTags: string[]): string {
  if (/180 degrees consulting|bruin microfinance/i.test(name)) return "Consulting";
  if (/ascend/i.test(name)) return "General Business & Econ";
  const hints = [...organizationCategories, ...categoryTags, name].join(" ").toLowerCase();
  const mapped = exploreCategories(name, organizationCategories, categoryTags);
  const priority = /consult/.test(hints)
    ? "Consulting"
    : /venture|\bvc\b|entrepreneur|startup/.test(hints)
      ? "Venture Capital & Entrepreneurship"
      : /sports|entertainment|media|film|healthcare|medical|biotech/.test(hints)
        ? "Industry-Specific"
        : /social impact|community service|financial literacy|microfinance|service|nonprofit|sustainab/.test(hints)
          ? "Social Impact & Financial Literacy"
          : /finance|invest|quant|trading|asset|equity|hedge|capital/.test(hints)
            ? "Investing & Markets"
            : "General Business & Econ";
  return mapped.includes(priority) ? priority : mapped[0];
}

export function mapLegacyDirectory(rows: Row[]): ClubSummary[] {
  const names = new Set<string>();
  return rows.map((r) => {
    const name = String(r.name ?? "");
    const organizationCategories = (r.organization_categories ?? []) as string[];
    const categoryTags = (r.category_tags ?? []) as string[];
    const mappedCategories = Array.isArray(r.explore_categories) && r.explore_categories.length
      ? r.explore_categories as string[]
      : exploreCategories(name, organizationCategories, categoryTags);
    const category = mappedCategories.includes(legacyCategory(name, organizationCategories, categoryTags))
      ? legacyCategory(name, organizationCategories, categoryTags)
      : mappedCategories[0];
    const rawMemberType = String(r.membership_type ?? "").toLowerCase();
    const memberType = rawMemberType.includes("graduate") && rawMemberType.includes("undergraduate")
      ? "both"
      : rawMemberType.includes("graduate") ? "graduate" : "undergraduate";
    const slug = String(r.slug ?? "").trim() || uniqueSlug(name, names);
    names.add(slug);
    return {
      id: String(r.id), slug, name, category, categories: mappedCategories,
      tags: [...new Set([...deriveTags({ name, category, sole1: categoryTags[0], sole2: categoryTags[1] }), ...categoryTags])],
      majors: [], memberType,
      commitmentMin: null, commitmentMax: null,
      meetingDays: [], shortDescription: clubDescription(name), logoUrl: r.logo_url || (name === "Ascend at UCLA" ? "/clubs/ascend-at-ucla.png" : name === "180 Degrees Consulting" ? "/clubs/180-degrees-consulting.png" : name === "Bruin Microfinance" ? "/clubs/bruin-microfinance.png" : null),
      brandColors: Array.isArray(r.brand_colors) ? r.brand_colors : [], saveCount: 0,
      applicationsOpenOverride: typeof r.applications_open_override === "boolean" ? r.applications_open_override : null,
      cycles: [], nextEventAt: null,
    };
  });
}

export function mapCycleSummary(r: Row): CycleSummary {
  return { id: r.id, term: r.term, year: r.year, opensAt: r.opens_at, deadlineAt: r.deadline_at, decisionsAt: r.decisions_at };
}

export function mapClubBase(r: Row) {
  const isAscend = r.name === "Ascend at UCLA";
  return {
    id: r.id as string,
    slug: r.slug as string,
    name: r.name as string,
    category: r.category as string,
    tags: (r.tags ?? []) as string[],
    majors: (r.majors ?? []) as string[],
    memberType: r.member_type,
    commitmentMin: r.commitment_min_hours ?? null,
    commitmentMax: r.commitment_max_hours ?? null,
    meetingDays: (r.meeting_days ?? []) as number[],
    shortDescription: clubDescription(r.name, r.short_description),
    logoUrl: r.logo_url || (isAscend ? "/clubs/ascend-at-ucla.png" : r.name === "Bruin Microfinance" ? "/clubs/bruin-microfinance.png" : null),
    brandColors: Array.isArray(r.brand_colors) ? r.brand_colors : [],
    applicationsOpenOverride: typeof r.applications_open_override === "boolean" ? r.applications_open_override : null,
  };
}

export type ClubIndexResult = { ok: true; clubs: ClubSummary[] } | { ok: false; reason: "not_configured" | "error" };

/** All clubs with summary fields for Explore, the palette, the landing and recommendations. Cached. */
export async function getClubIndex(): Promise<ClubIndexResult> {
  "use cache";
  cacheLife("hours");
  cacheTag("clubs");
  const supabase = createPublicClient();
  if (!supabase) return { ok: false, reason: "not_configured" };
  const [clubsRes, cyclesRes, countsRes, eventsRes] = await Promise.all([
    supabase.from("clubs").select(DIRECTORY_WITH_BRANDING).order("name"),
    supabase.from("recruitment_cycles").select("id, club_id, term, year, opens_at, deadline_at, decisions_at"),
    supabase.from("club_save_counts").select("club_id, count"),
    supabase.from("club_events").select("club_id, starts_at").gte("starts_at", new Date(Date.now() - 86_400_000).toISOString()).order("starts_at"),
  ]);
  let directoryRows: Row[] | null = clubsRes.data as Row[] | null;
  if (clubsRes.error) {
    // The connected legacy Supabase project can lag behind the full schema.
    // Retry with only stable directory fields so optional metadata never takes
    // Explore, the tracker, or the applicant portal offline.
    console.warn("getClubIndex: retrying minimal club fields", clubsRes.error.message);
    const fallback = await supabase.from("clubs").select(`${LEGACY_DIRECTORY_FIELDS}, applications_open_override`).order("name");
    if (fallback.error) {
      const legacyFallback = await supabase.from("clubs").select(LEGACY_DIRECTORY_FIELDS).order("name");
      if (legacyFallback.error) {
        const minimal = await supabase.from("clubs").select("id, name").order("name");
        if (minimal.error) {
          console.error("getClubIndex", minimal.error.message);
          return { ok: false, reason: "error" };
        }
        directoryRows = minimal.data as Row[] | null;
      } else {
        directoryRows = legacyFallback.data as Row[] | null;
      }
    } else directoryRows = fallback.data as Row[] | null;
  }
  const cyclesByClub = new Map<string, CycleSummary[]>();
  for (const c of cyclesRes.data ?? []) {
    const list = cyclesByClub.get(c.club_id) ?? [];
    list.push(mapCycleSummary(c));
    cyclesByClub.set(c.club_id, list);
  }
  const counts = new Map<string, number>((countsRes.data ?? []).map((r: Row) => [r.club_id, r.count]));
  const nextEvent = new Map<string, string>();
  for (const e of eventsRes.data ?? []) if (!nextEvent.has(e.club_id)) nextEvent.set(e.club_id, e.starts_at);
  const clubs: ClubSummary[] = mapLegacyDirectory((directoryRows ?? []).filter((r: Row) => r.is_listed === true && r.name !== "Quad Team" && !ENGINEERING_STEM_CLUB_NAMES.has(String(r.name)) && !isEngineeringOrStemClub(r)) as Row[])
    .map((club) => ({
    ...club,
    saveCount: counts.get(club.id) ?? 0,
    cycles: withQuadTeamDeadline(club.id, cyclesByClub.get(club.id) ?? [], (cycle) => cycle),
    nextEventAt: nextEvent.get(club.id) ?? null,
    }));
  return { ok: true, clubs };
}

export function mapClub(r: Row): Club {
  const isAscend = r.name === "Ascend at UCLA";
  return {
    ...mapClubBase(r),
    saveCount: 0,
    soleId: r.sole_id ?? null,
    soleVerified: r.sole_verified,
    advisor: r.advisor ?? null,
    contactEmail: r.contact_email || (r.name === "Rho Epsilon Iota (REI)" ? "ucla@rhoepsiloniota.org" : isAscend ? "ascendatucla@gmail.com" : null),
    about: r.about || (isAscend ? "Ascend at UCLA is a business club that prepares its members to manage or start a business. Each session is either a hands-on activity across business pillars such as accounting, finance, marketing, operations, human resources, and negotiation, or a conversation with entrepreneurs and specialists.\n\nThe UCLA chapter is part of Ascend, a Pan-Asian business leadership community with more than 60,000 members, 45+ student chapters, and 20+ professional chapters. Members have practiced negotiation, delivered live sales pitches, and worked through cases in fashion and microfinance.\n\nThe club has hosted business leaders from Deloitte Consulting, Google Cloud, Morgan Stanley, Barclays, Citi, and Lehman Brothers, and has run workshops with McKinsey and UCLA Anderson. Current programming includes student founders, MBA-style cases, company valuation, financial statements, and marketing and operations challenges.\n\nFounded in 2019, Ascend at UCLA reports approximately 25 active members. It welcomes all majors and reports no GPA or additional eligibility requirements." : null),
    activities: Array.isArray(r.activities) && r.activities.length ? r.activities : isAscend ? ["Practice accounting, finance, marketing, operations, human resources, and negotiation through hands-on activities.", "Learn from entrepreneurs, business specialists, and student founders.", "Work through MBA-style cases and real business challenges.", "Connect with mentors and professionals through the Ascend community."] : [],
    memberRoles: r.member_roles ?? [],
    focusAreas: r.focus_areas ?? [],
    pastProjects: Array.isArray(r.past_projects) ? r.past_projects : [],
    websiteUrl: r.website_url ?? r.website ?? null,
    instagramUrl: r.instagram_url || (isAscend ? "https://www.instagram.com/ascendatucla/" : null),
    linkedinUrl: r.linkedin_url ?? null,
    applyUrl: r.apply_url ?? null,
    meetingTime: r.meeting_time ?? null,
    meetingFormat: r.meeting_format ?? null,
    meetingLocation: r.meeting_location ?? null,
    soleCategory1: r.sole_category_1 ?? null,
    soleCategory2: r.sole_category_2 ?? null,
    sourceList: r.source_list ?? null,
    recruitingWindow: r.recruiting_window ?? (isAscend ? "Fall, Winter" : null),
    applicationDetails: r.application_details ?? (isAscend ? "Recruitment is for General Members. Winter 2027 dates, application prompts, and the decision timeline are still being finalized. A resume and LinkedIn profile are optional." : null),
    foundedYear: r.founded_year ?? (isAscend ? 2019 : null),
    memberCount: r.member_count ?? (isAscend ? 25 : null),
    updatedAt: r.updated_at,
  };
}

export function mapEvent(r: Row): ClubEvent {
  return {
    id: r.id,
    clubId: r.club_id,
    cycleId: r.cycle_id ?? null,
    type: r.type ?? r.event_type,
    title: r.title,
    startsAt: r.starts_at,
    endsAt: r.ends_at ?? null,
    allDay: r.all_day ?? false,
    location: r.location ?? null,
    url: r.url ?? r.source_url ?? null,
    description: r.description ?? null,
    isPublic: r.is_public,
  };
}

export function mapCycle(r: Row): RecruitmentCycle {
  return {
    ...mapCycleSummary(r),
    clubId: r.club_id,
    applyUrl: r.apply_url ?? null,
    hasInfoSession: r.has_info_session,
    hasCoffeeChats: r.has_coffee_chats,
    hasInterviews: r.has_interviews,
    requirements: r.requirements ?? [],
    prompts: ((r.essay_prompts ?? []) as Row[])
      .map((p) => ({ id: p.id, position: p.position, prompt: p.prompt, wordLimit: p.word_limit ?? null, charLimit: p.char_limit ?? null }))
      .sort((a, b) => a.position - b.position),
  };
}

export type ClubPageData = {
  club: Club;
  cycles: RecruitmentCycle[];
  events: ClubEvent[];
  posts: ClubPost[];
};

/** Club detail by slug, with cycles, prompts and public events. Cached per slug. */
export async function getClubBySlug(slug: string): Promise<ClubPageData | null> {
  "use cache";
  cacheLife("hours");
  cacheTag("clubs", `club-slug:${slug}`);
  const supabase = createPublicClient();
  if (!supabase) return null;
  const { data: row } = await supabase.from("clubs").select("*").eq("slug", slug).maybeSingle();
  if (!row || row.is_listed !== true || row.name === "Quad Team") return null;
  cacheTag(`club:${row.id}`);
  const [cycles, events, posts] = await Promise.all([getClubCycles(row.id), getClubEvents(row.id), getClubPosts(row.id)]);
  // The legacy directory stores public recruitment events without a cycle ID.
  // Associate them with the matching recruitment window for the timeline.
  const linkedEvents = events.map((event) => {
    if (event.cycleId || !["info_session", "coffee_chat", "interview", "deadline", "recruitment_event"].includes(event.type)) return event;
    const time = new Date(event.startsAt).getTime();
    const matching = cycles
      .filter((cycle) => cycle.opensAt && cycle.deadlineAt &&
        time >= new Date(cycle.opensAt).getTime() - 14 * 86400000 &&
        time <= new Date(cycle.deadlineAt).getTime() + 30 * 86400000)
      .sort((a, b) => Math.abs(time - new Date(a.opensAt!).getTime()) - Math.abs(time - new Date(b.opensAt!).getTime()))[0];
    return matching ? { ...event, cycleId: matching.id } : event;
  });
  return { club: mapClub(row), cycles, events: linkedEvents, posts };
}

export function mapPost(r: Row): ClubPost {
  return { id: r.id, clubId: r.club_id, title: r.title, body: r.body, imageUrl: r.image_url ?? null, linkUrl: r.link_url ?? null, publishedAt: r.published_at, eventAt: r.event_at ?? null, expiresAt: r.expires_at ?? null, isFeatured: Boolean(r.is_featured), status: r.status ?? (r.is_published ? "published" : "draft") };
}

const POST_FIELDS = "id, club_id, title, body, image_url, link_url, published_at, event_at, expires_at, is_featured, status, is_published";

export async function getClubPosts(clubId: string): Promise<ClubPost[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("clubs", `club:${clubId}`);
  const supabase = createPublicClient();
  if (!supabase) return [];
  const { data, error } = await supabase.from("club_posts").select(POST_FIELDS).eq("club_id", clubId).eq("status", "published").eq("is_published", true).or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`).order("published_at", { ascending: false }).limit(30);
  if (error) {
    console.warn("getClubPosts", error.message);
    return [];
  }
  return (data ?? []).map(mapPost);
}

/** Latest published posts from clubs this signed-in user tracks or has applied to. */
export async function getStudentClubPosts(userId: string): Promise<TrackedClubPost[]> {
  const supabase = await createClient();
  if (!supabase) return [];
  const [{ data: tracked, error: trackerError }, { data: applied, error: applicationError }] = await Promise.all([
    supabase.from("tracker_entries").select("club_id").eq("user_id", userId),
    supabase.from("club_applications").select("club_id").eq("user_id", userId).eq("status", "submitted"),
  ]);
  if (trackerError) {
    console.warn("getStudentClubPosts tracker", trackerError.message);
    return [];
  }
  if (applicationError) console.warn("getStudentClubPosts applications", applicationError.message);
  const clubIds = [...new Set([...(tracked ?? []), ...(applied ?? [])].map((entry) => String(entry.club_id)))];
  if (!clubIds.length) return [];
  const { data, error } = await supabase.from("club_posts").select(POST_FIELDS).eq("status", "published").eq("is_published", true).or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`).in("club_id", clubIds).order("published_at", { ascending: false }).limit(100);
  if (error) {
    console.warn("getStudentClubPosts", error.message);
    return [];
  }
  const { data: clubs, error: clubsError } = await supabase.from("clubs").select("id, name, slug, logo_url, category").in("id", clubIds);
  if (clubsError) {
    console.warn("getStudentClubPosts clubs", clubsError.message);
    return [];
  }
  const byId = new Map((clubs ?? []).map((club) => [String(club.id), { name: club.name as string, slug: club.slug as string, logoUrl: (club.logo_url as string | null) ?? null, category: club.category as string }]));
  return (data ?? []).flatMap((row) => {
    const club = byId.get(String(row.club_id));
    return club ? [{ ...mapPost(row), clubName: club.name, clubSlug: club.slug, clubLogoUrl: club.logoUrl, clubCategory: club.category }] : [];
  }).sort((a, b) => Number(Boolean(b.isFeatured)) - Number(Boolean(a.isFeatured)) || Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
}

/** @deprecated use getStudentClubPosts; retained for existing imports during migration. */
export const getTrackedClubPosts = getStudentClubPosts;

export async function getClubCycles(clubId: string): Promise<RecruitmentCycle[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("clubs", `club:${clubId}`);
  const supabase = createPublicClient();
  if (!supabase) return [];
  const { data } = await supabase
    .from("recruitment_cycles")
    .select("*, essay_prompts(*)")
    .eq("club_id", clubId)
    .order("year", { ascending: true });
  return withQuadTeamDeadline(clubId, (data ?? []).map(mapCycle), (cycle) => ({
    ...cycle,
    clubId,
    applyUrl: null,
    hasInfoSession: false,
    hasCoffeeChats: false,
    hasInterviews: false,
    requirements: [],
    prompts: [],
  }));
}

export async function getClubEvents(clubId: string): Promise<ClubEvent[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("clubs", `club:${clubId}`);
  const supabase = createPublicClient();
  if (!supabase) return [];
  const { data, error } = await supabase.from("club_events").select("*").eq("club_id", clubId).eq("is_public", true).order("starts_at");
  if (error?.code === "42703" && error.message.includes("is_public")) {
    const legacy = await supabase.from("club_events").select("*").eq("club_id", clubId).order("starts_at");
    return (legacy.data ?? []).map((event) => mapEvent({ ...event, is_public: true }));
  }
  return (data ?? []).map(mapEvent);
}

/** Old slug → new slug (or "/explore" when the redirect has no club). Cached. */
export async function getSlugRedirect(slug: string): Promise<string | null> {
  "use cache";
  cacheLife("hours");
  cacheTag("clubs");
  const supabase = createPublicClient();
  if (!supabase) return null;
  const { data } = await supabase.from("club_slug_redirects").select("club_id, clubs(slug)").eq("old_slug", slug).maybeSingle();
  if (!data) return null;
  const target = (data as Row).clubs?.slug as string | undefined;
  return target ? `/clubs/${target}` : "/explore";
}

/** Upcoming public club events across all clubs (landing "Coming up at UCLA"). */
export async function getUpcomingPublicEvents(limit = 6): Promise<(ClubEvent & { clubName: string; clubSlug: string })[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("clubs");
  const supabase = createPublicClient();
  if (!supabase) return [];
  const { data } = await supabase
    .from("club_events")
    .select("*, clubs(name, slug)")
    .eq("is_public", true)
    .eq("clubs.is_listed", true)
    .neq("clubs.name", "Quad Team")
    .gte("starts_at", new Date().toISOString())
    .order("starts_at")
    .limit(limit);
  return (data ?? []).map((r: Row) => ({ ...mapEvent(r), clubName: r.clubs?.name ?? "", clubSlug: r.clubs?.slug ?? "" }));
}

/** Major save counts for social proof (aggregate view; never exposes user ids). */
export async function getMajorSaveSignals(): Promise<Record<string, Record<string, number>>> {
  "use cache";
  cacheLife("hours");
  cacheTag("clubs", "signals");
  const supabase = createPublicClient();
  if (!supabase) return {};
  const { data } = await supabase.from("club_major_save_counts").select("club_id, major, count");
  const out: Record<string, Record<string, number>> = {};
  for (const r of (data ?? []) as Row[]) {
    out[r.club_id] ??= {};
    out[r.club_id][r.major] = r.count;
  }
  return out;
}

export async function getMajorsList(): Promise<string[]> {
  "use cache";
  cacheLife("days");
  cacheTag("majors");
  const supabase = createPublicClient();
  if (!supabase) return [];
  const { data } = await supabase.from("majors").select("name").order("name");
  return (data ?? []).map((r: Row) => r.name as string);
}

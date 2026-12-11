import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/server";
import type { Club, ClubEvent, ClubSummary, CycleSummary, RecruitmentCycle } from "@/lib/types";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

const SUMMARY_FIELDS =
  "id, slug, name, category, tags, majors, member_type, selectivity, commitment_min_hours, commitment_max_hours, meeting_days, short_description, logo_url";

export function mapCycleSummary(r: Row): CycleSummary {
  return { id: r.id, term: r.term, year: r.year, opensAt: r.opens_at, deadlineAt: r.deadline_at, decisionsAt: r.decisions_at };
}

export function mapClubBase(r: Row) {
  return {
    id: r.id as string,
    slug: r.slug as string,
    name: r.name as string,
    category: r.category as string,
    tags: (r.tags ?? []) as string[],
    majors: (r.majors ?? []) as string[],
    memberType: r.member_type,
    selectivity: r.selectivity,
    commitmentMin: r.commitment_min_hours ?? null,
    commitmentMax: r.commitment_max_hours ?? null,
    meetingDays: (r.meeting_days ?? []) as number[],
    shortDescription: r.short_description ?? null,
    logoUrl: r.logo_url ?? null,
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
    supabase.from("clubs").select(SUMMARY_FIELDS).order("name"),
    supabase.from("recruitment_cycles").select("id, club_id, term, year, opens_at, deadline_at, decisions_at"),
    supabase.from("club_save_counts").select("club_id, count"),
    supabase.from("club_events").select("club_id, starts_at").gte("starts_at", new Date(Date.now() - 86_400_000).toISOString()).order("starts_at"),
  ]);
  if (clubsRes.error) {
    console.error("getClubIndex", clubsRes.error.message);
    return { ok: false, reason: "error" };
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
  const clubs: ClubSummary[] = (clubsRes.data ?? []).map((r: Row) => ({
    ...mapClubBase(r),
    saveCount: counts.get(r.id) ?? 0,
    cycles: cyclesByClub.get(r.id) ?? [],
    nextEventAt: nextEvent.get(r.id) ?? null,
  }));
  return { ok: true, clubs };
}

export function mapClub(r: Row): Club {
  return {
    ...mapClubBase(r),
    saveCount: 0,
    soleId: r.sole_id ?? null,
    soleVerified: r.sole_verified,
    advisor: r.advisor ?? null,
    contactEmail: r.contact_email ?? null,
    about: r.about ?? null,
    activities: r.activities ?? [],
    websiteUrl: r.website_url ?? null,
    instagramUrl: r.instagram_url ?? null,
    linkedinUrl: r.linkedin_url ?? null,
    applyUrl: r.apply_url ?? null,
    meetingTime: r.meeting_time ?? null,
    meetingFormat: r.meeting_format ?? null,
    meetingLocation: r.meeting_location ?? null,
    soleCategory1: r.sole_category_1 ?? null,
    soleCategory2: r.sole_category_2 ?? null,
    sourceList: r.source_list ?? null,
    updatedAt: r.updated_at,
  };
}

export function mapEvent(r: Row): ClubEvent {
  return {
    id: r.id,
    clubId: r.club_id,
    cycleId: r.cycle_id ?? null,
    type: r.type,
    title: r.title,
    startsAt: r.starts_at,
    endsAt: r.ends_at ?? null,
    allDay: r.all_day,
    location: r.location ?? null,
    url: r.url ?? null,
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
};

/** Club detail by slug, with cycles, prompts and public events. Cached per slug. */
export async function getClubBySlug(slug: string): Promise<ClubPageData | null> {
  "use cache";
  cacheLife("hours");
  cacheTag("clubs", `club-slug:${slug}`);
  const supabase = createPublicClient();
  if (!supabase) return null;
  const { data: row } = await supabase.from("clubs").select("*").eq("slug", slug).maybeSingle();
  if (!row) return null;
  cacheTag(`club:${row.id}`);
  const [cycles, events] = await Promise.all([getClubCycles(row.id), getClubEvents(row.id)]);
  return { club: mapClub(row), cycles, events };
}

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
  return (data ?? []).map(mapCycle);
}

export async function getClubEvents(clubId: string): Promise<ClubEvent[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("clubs", `club:${clubId}`);
  const supabase = createPublicClient();
  if (!supabase) return [];
  const { data } = await supabase.from("club_events").select("*").eq("club_id", clubId).eq("is_public", true).order("starts_at");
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

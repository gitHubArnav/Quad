import "server-only";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Club } from "@/lib/types";
import { isApplicationClubName } from "@/lib/application-clubs";
import { mapClub, mapCycle, mapEvent, mapPost } from "./clubs";

/** Admin reads use the session client; RLS allows admins to see everything they need. */
export async function adminClubsOverview() {
  const supabase = await createClient();
  if (!supabase) return null;
  const admin = createAdminClient();
  const [clubs, cycles, events, suggestions, users] = await Promise.all([
    supabase.from("clubs").select("*").order("name"),
    supabase.from("recruitment_cycles").select("id, club_id, term, year, opens_at, deadline_at, decisions_at"),
    supabase.from("club_events").select("id, club_id"),
    supabase.from("club_suggestions").select("id, status"),
    admin ? admin.from("profiles").select("id", { count: "exact", head: true }) : Promise.resolve({ count: null }),
  ]);
  const list = (clubs.data ?? []).filter((r) => isApplicationClubName(r.name)).map(mapClub);
  const cyclesBy = new Map<string, typeof cycles.data>();
  for (const c of cycles.data ?? []) cyclesBy.set(c.club_id, [...(cyclesBy.get(c.club_id) ?? []), c]);
  const eventCount = new Map<string, number>();
  for (const e of events.data ?? []) eventCount.set(e.club_id, (eventCount.get(e.club_id) ?? 0) + 1);
  return {
    clubs: list.map((c) => ({
      club: c,
      cycles: (cyclesBy.get(c.id) ?? []).map((x) => ({ id: x.id, term: x.term, year: x.year, opensAt: x.opens_at, deadlineAt: x.deadline_at, decisionsAt: x.decisions_at })),
      events: eventCount.get(c.id) ?? 0,
      completeness: completeness(c, (cyclesBy.get(c.id) ?? []).length, eventCount.get(c.id) ?? 0),
    })),
    openSuggestions: (suggestions.data ?? []).filter((s) => s.status === "open").length,
    users: users.count ?? 0,
  };
}

export function completeness(c: Club, cycles: number, events: number): number {
  const checks = [c.shortDescription, c.about, c.meetingDays.length > 0, c.websiteUrl || c.instagramUrl, cycles > 0, events > 0];
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
}

export async function adminClub(id: string) {
  const supabase = await createClient();
  if (!supabase) return null;
  const [club, cycles, events, posts] = await Promise.all([
    supabase.from("clubs").select("*").eq("id", id).maybeSingle(),
    supabase.from("recruitment_cycles").select("*, essay_prompts(*)").eq("club_id", id).order("year"),
    supabase.from("club_events").select("*").eq("club_id", id).order("starts_at"),
    supabase.from("club_posts").select("id, club_id, title, body, image_url, link_url, published_at, is_published").eq("club_id", id).order("published_at", { ascending: false }),
  ]);
  if (!club.data || !isApplicationClubName(club.data.name)) return null;
  return { club: mapClub(club.data), cycles: (cycles.data ?? []).map(mapCycle), events: (events.data ?? []).map(mapEvent), posts: (posts.data ?? []).map((post) => ({ ...mapPost(post), isPublished: post.is_published })) };
}

export async function adminSuggestions(status: string) {
  const supabase = await createClient();
  if (!supabase) return [];
  const { data } = await supabase
    .from("club_suggestions")
    .select("*, clubs(name, id)")
    .eq("status", status)
    .order("created_at", { ascending: false });
  const admin = createAdminClient();
  const userIds = [...new Set((data ?? []).map((row) => row.user_id).filter(Boolean))];
  const { data: profiles } = admin && userIds.length ? await admin.from("profiles").select("id, email").in("id", userIds) : { data: [] };
  const emailById = new Map((profiles ?? []).map((row) => [String(row.id), row.email]));
  return (data ?? []).map((row) => ({ ...row, profiles: { email: emailById.get(String(row.user_id)) ?? null } }));
}

export async function adminFeedback() {
  const supabase = await createClient();
  if (!supabase) return [];
  const { data } = await supabase.from("feedback").select("*").order("created_at", { ascending: false }).limit(500);
  const admin = createAdminClient();
  const userIds = [...new Set((data ?? []).map((row) => row.user_id).filter(Boolean))];
  const { data: profiles } = admin && userIds.length ? await admin.from("profiles").select("id, email").in("id", userIds) : { data: [] };
  const emailById = new Map((profiles ?? []).map((row) => [String(row.id), row.email]));
  return (data ?? []).map((row) => ({ ...row, profiles: { email: emailById.get(String(row.user_id)) ?? null } }));
}

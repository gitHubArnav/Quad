import type { Metadata } from "next";
import { Suspense } from "react";
import { PageContainer } from "@/components/quad/PageHeader";
import { createClient } from "@/lib/supabase/server";
import { getClubIndex } from "@/lib/data/clubs";
import { getRecommendations } from "@/lib/data/recs";
import { getGoogleStatus } from "@/lib/data/shell";
import { getCalendar, getReminders, getTrackerEntries, getUserClubs, getViewer } from "@/lib/data/user";
import { isGoogleConfigured } from "@/lib/env";
import { nextDeadline } from "@/lib/recruitment";
import { addDays, dayKey } from "@/lib/dates";
import type { CalendarItem } from "@/lib/types";
import { ForYouSkeleton, ForYouView } from "./for-you-view";

export const metadata: Metadata = { title: "Dashboard" };

async function getApplicationSummary(userId: string) {
  const client = await createClient();
  if (!client) return null;
  const { data, error } = await client.from("club_applications").select("status").eq("user_id", userId);
  if (error) return null;
  return {
    drafts: (data ?? []).filter((row) => row.status === "draft").length,
    submitted: (data ?? []).filter((row) => row.status === "submitted").length,
  };
}

async function ForYouData() {
  const viewer = await getViewer();
  if (!viewer?.profile) return null;
  const now = new Date();
  const in14 = new Date(now.getTime() + 14 * 86_400_000);
  const [recs, index, entries, userClubs, reminders, calendar, google, applicationSummary] = await Promise.all([
    getRecommendations(viewer.profile, now),
    getClubIndex(),
    getTrackerEntries(),
    getUserClubs(),
    getReminders(),
    getCalendar(now, in14).catch(() => null),
    getGoogleStatus(viewer.userId),
    getApplicationSummary(viewer.userId),
  ]);
  const clubs = index.ok ? index.clubs : [];
  const byId = new Map(clubs.map((c) => [c.id, c]));

  // Next up: calendar items (incl. tracked deadlines and reminders) + saved-not-tracked deadlines within 7 days.
  const trackedIds = new Set(entries.map((e) => e.clubId));
  const savedDeadlines: CalendarItem[] = [];
  const in7 = new Date(now.getTime() + 7 * 86_400_000);
  for (const uc of userClubs) {
    if (!uc.saved || trackedIds.has(uc.clubId)) continue;
    const c = byId.get(uc.clubId);
    if (!c) continue;
    const d = nextDeadline(c.cycles, now);
    if (d && new Date(d) <= in7) {
      const cyc = c.cycles.find((x) => x.deadlineAt === d)!;
      savedDeadlines.push({
        key: `deadline-${cyc.id}`, kind: "deadline", sourceId: cyc.id, type: "deadline", title: `${c.name} application`, startsAt: d, endsAt: null,
        allDay: false, location: null, url: null, description: null, clubId: c.id, clubName: c.name, clubSlug: c.slug, note: "Saved · not tracking",
      });
    }
  }
  const nextUp = calendar === null ? null : [...calendar, ...savedDeadlines].sort((a, b) => a.startsAt.localeCompare(b.startsAt)).slice(0, 5);

  const applications = entries.map((e) => ({ entry: e, club: byId.get(e.clubId) })).filter((x) => x.club) as { entry: (typeof entries)[number]; club: (typeof clubs)[number] }[];

  const hideUntil = typeof viewer.profile.preferences.hideGoogleCtaUntil === "string" ? viewer.profile.preferences.hideGoogleCtaUntil : null;
  const showGoogleCta = isGoogleConfigured() && !google.connected && userClubs.some((c) => c.saved) && (!hideUntil || new Date(hideUntil) < now);

  const weekEnd = new Date(now.getTime() + 7 * 86_400_000);
  const tomorrow = addDays(dayKey(now), 1);
  const deadlinesThisWeek = (calendar ?? []).filter((i) => i.kind === "deadline" && new Date(i.startsAt) <= weekEnd).length;
  const interviewsSoon = (calendar ?? []).filter((i) => i.type === "interview" && dayKey(i.startsAt) === tomorrow).length;
  const active = entries.filter((e) => e.status !== "result" && e.status !== "member").length;

  return (
    <ForYouView
      profile={viewer.profile}
      email={viewer.email}
      recs={recs.slice(0, 40)}
      nextUp={nextUp}
      applications={applications}
      applicationSummary={applicationSummary}
      reminders={reminders}
      google={{ connected: google.connected, lastSyncedAt: google.lastSyncedAt, showCta: showGoogleCta }}
      counts={{ deadlinesThisWeek, interviewsSoon, active }}
    />
  );
}

export default function ForYouPage() {
  return (
    <PageContainer>
      <Suspense fallback={<ForYouSkeleton />}>
        <ForYouData />
      </Suspense>
    </PageContainer>
  );
}

import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { CalendarItem } from "@/lib/types";
import { toCalendarItem } from "./user";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

/**
 * Part 10.5 calendar inclusion rules for any user, using a service-role client
 * (ICS feed by token, Google sync, cron). Mirrors the get_user_calendar RPC, which the
 * signed-in calendar page uses with the user's own session.
 */
export async function computeUserCalendar(
  db: SupabaseClient,
  userId: string,
  from: Date,
  to: Date,
  opts: { includeReminders?: boolean } = {},
): Promise<CalendarItem[]> {
  const [profileRes, trackedRes, incRes, excRes, personalRes, remindersRes] = await Promise.all([
    db.from("profiles").select("auto_add_tracked_events, google_include_reminders").eq("id", userId).maybeSingle(),
    db.from("tracker_entries").select("id, club_id, pipeline").eq("user_id", userId),
    db.from("calendar_inclusions").select("club_event_id").eq("user_id", userId),
    db.from("calendar_exclusions").select("club_event_id").eq("user_id", userId),
    db.from("personal_events").select("*").eq("user_id", userId).lt("starts_at", to.toISOString()).gte("starts_at", new Date(from.getTime() - 86_400_000).toISOString()),
    db.from("reminders").select("*, tracker_entries(club_id)").eq("user_id", userId).eq("done", false).gte("remind_at", from.toISOString()).lt("remind_at", to.toISOString()),
  ]);
  const autoAdd = profileRes.data?.auto_add_tracked_events ?? true;
  const tracked = (trackedRes.data ?? []) as Row[];
  const trackedClubIds = tracked.map((t) => t.club_id);
  const appClubIds = tracked.filter((t) => t.pipeline === "application").map((t) => t.club_id);
  const included = new Set<string>((incRes.data ?? []).map((r: Row) => r.club_event_id));
  const excluded = new Set<string>((excRes.data ?? []).map((r: Row) => r.club_event_id));

  const rows: Row[] = [];

  const eventIds = [...included];
  const eventQueries: Promise<{ data: Row[] | null }>[] = [];
  if (autoAdd && trackedClubIds.length) {
    eventQueries.push(
      db.from("club_events").select("*").in("club_id", trackedClubIds).lt("starts_at", to.toISOString()).gte("starts_at", from.toISOString()) as any,
    );
  }
  if (eventIds.length) {
    eventQueries.push(db.from("club_events").select("*").in("id", eventIds).lt("starts_at", to.toISOString()).gte("starts_at", from.toISOString()) as any);
  }
  const seen = new Set<string>();
  const trackedSet = new Set(trackedClubIds);
  for (const res of await Promise.all(eventQueries)) {
    for (const e of res.data ?? []) {
      if (seen.has(e.id)) continue;
      const auto = autoAdd && trackedSet.has(e.club_id);
      if (auto && excluded.has(e.id)) {
        if (!included.has(e.id)) continue;
      }
      if (!auto && !included.has(e.id)) continue;
      seen.add(e.id);
      rows.push({
        kind: "club_event",
        source_id: e.id,
        type: e.type,
        title: e.title,
        starts_at: e.starts_at,
        ends_at: e.ends_at,
        all_day: e.all_day,
        location: e.location,
        url: e.url,
        description: e.description,
        club_id: e.club_id,
        inclusion: auto && !excluded.has(e.id) ? "auto" : "explicit",
        updated_at: e.updated_at,
      });
    }
  }

  if (appClubIds.length) {
    const { data } = await db
      .from("recruitment_cycles")
      .select("id, club_id, deadline_at, apply_url, updated_at")
      .in("club_id", appClubIds)
      .not("deadline_at", "is", null)
      .gte("deadline_at", from.toISOString())
      .lt("deadline_at", to.toISOString());
    for (const c of data ?? []) {
      rows.push({
        kind: "deadline", source_id: c.id, type: "deadline", title: "Application deadline", starts_at: c.deadline_at,
        ends_at: null, all_day: false, location: null, url: c.apply_url, description: null, club_id: c.club_id, updated_at: c.updated_at,
      });
    }
  }

  for (const p of (personalRes.data ?? []) as Row[]) {
    rows.push({
      kind: "personal_event", source_id: p.id, type: p.type, title: p.title, starts_at: p.starts_at, ends_at: p.ends_at,
      all_day: p.all_day, location: p.location, url: null, description: p.notes, club_id: p.club_id, updated_at: p.updated_at,
      reminder_minutes: p.reminder_minutes,
    });
  }

  const includeReminders = opts.includeReminders ?? true;
  if (includeReminders) {
    for (const r of (remindersRes.data ?? []) as Row[]) {
      rows.push({
        kind: "reminder", source_id: r.id, type: "reminder", title: r.text, starts_at: r.remind_at, ends_at: null, all_day: false,
        location: null, url: null, description: null, club_id: r.tracker_entries?.club_id ?? null, updated_at: r.created_at,
      });
    }
  }

  const clubIds = [...new Set(rows.map((r) => r.club_id).filter(Boolean))];
  const clubs = new Map<string, { name: string; slug: string }>();
  if (clubIds.length) {
    const { data } = await db.from("clubs").select("id, name, slug").in("id", clubIds);
    for (const c of (data ?? []) as Row[]) clubs.set(c.id, { name: c.name, slug: c.slug });
  }
  return rows
    .map((r) => ({ ...toCalendarItem(r, clubs), updatedAt: r.updated_at as string | undefined, reminderMinutes: r.reminder_minutes as number | undefined }))
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

export type SyncableItem = CalendarItem & { updatedAt?: string; reminderMinutes?: number };

import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { computeUserCalendar } from "@/lib/data/calendar";
import type {
  CalendarItem,
  PersonalEvent,
  Profile,
  Reminder,
  StatusHistory,
  TrackerEntry,
  UserClub,
} from "@/lib/types";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

export function mapProfile(r: Row): Profile {
  return {
    id: r.id,
    email: r.email,
    displayName: r.display_name ?? null,
    role: r.role,
    year: r.year ?? null,
    majors: r.majors ?? [],
    minors: r.minors ?? [],
    undeclared: r.undeclared,
    interests: r.interests ?? [],
    goals: r.goals ?? [],
    hoursBucket: r.hours_bucket ?? null,
    clubTypePref: r.club_type_pref,
    availableDays: r.available_days ?? [],
    includeGradClubs: r.include_grad_clubs,
    autoAddTrackedEvents: r.auto_add_tracked_events,
    googleIncludeReminders: r.google_include_reminders,
    emailReminders: r.email_reminders,
    dailyDigest: r.daily_digest,
    preferences: r.preferences ?? {},
    onboardingStep: r.onboarding_step,
    onboardingCompletedAt: r.onboarding_completed_at ?? null,
    icsToken: r.ics_token,
  };
}

export function mapEntry(r: Row): TrackerEntry {
  return {
    id: r.id,
    clubId: r.club_id,
    pipeline: r.pipeline,
    status: r.status,
    resultOutcome: r.result_outcome ?? null,
    coffeeChatAt: r.coffee_chat_at ?? null,
    interviewAt: r.interview_at ?? null,
    position: r.position ?? 0,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export function mapReminder(r: Row): Reminder {
  return {
    id: r.id,
    entryId: r.entry_id ?? null,
    personalEventId: r.personal_event_id ?? null,
    text: r.text,
    remindAt: r.remind_at,
    relativeTo: r.relative_to ?? null,
    offsetMinutes: r.offset_minutes ?? null,
    done: r.done,
  };
}

export function mapPersonalEvent(r: Row): PersonalEvent {
  return {
    id: r.id,
    clubId: r.club_id ?? null,
    entryId: r.entry_id ?? null,
    type: r.type,
    title: r.title,
    startsAt: r.starts_at,
    endsAt: r.ends_at ?? null,
    allDay: r.all_day,
    location: r.location ?? null,
    notes: r.notes ?? null,
    reminderMinutes: r.reminder_minutes ?? null,
  };
}

export type Viewer = { userId: string; email: string; profile: Profile | null };

/** The signed-in user and their profile, or null. Per request (deduped with React cache). */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  const supabase = await createClient();
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  const { data: row } = await supabase.from("profiles").select("*").eq("id", data.user.id).maybeSingle();
  return { userId: data.user.id, email: data.user.email ?? "", profile: row ? mapProfile(row) : null };
});

export const getUserClubs = cache(async (): Promise<UserClub[]> => {
  const supabase = await createClient();
  if (!supabase) return [];
  const { data } = await supabase.from("user_clubs").select("club_id, saved, saved_at, dismissed");
  return (data ?? []).map((r: Row) => ({ clubId: r.club_id, saved: r.saved, savedAt: r.saved_at, dismissed: r.dismissed }));
});

export const getTrackerEntries = cache(async (): Promise<TrackerEntry[]> => {
  const supabase = await createClient();
  if (!supabase) return [];
  const { data } = await supabase.from("tracker_entries").select("*").order("position");
  return (data ?? []).map(mapEntry);
});

export async function getStatusHistory(entryId: string): Promise<StatusHistory[]> {
  const supabase = await createClient();
  if (!supabase) return [];
  const { data } = await supabase.from("tracker_status_history").select("*").eq("entry_id", entryId).order("changed_at");
  return (data ?? []).map((r: Row) => ({
    id: r.id,
    entryId: r.entry_id,
    fromStatus: r.from_status,
    toStatus: r.to_status,
    outcome: r.outcome,
    changedAt: r.changed_at,
    source: r.source ?? "student",
  }));
}

export const getReminders = cache(async (): Promise<Reminder[]> => {
  const supabase = await createClient();
  if (!supabase) return [];
  const { data } = await supabase.from("reminders").select("*").order("remind_at");
  return (data ?? []).map(mapReminder);
});

export const getPersonalEvents = cache(async (): Promise<PersonalEvent[]> => {
  const supabase = await createClient();
  if (!supabase) return [];
  const { data } = await supabase.from("personal_events").select("*").order("starts_at");
  return (data ?? []).map(mapPersonalEvent);
});

export const getCalendarInclusions = cache(async () => {
  const supabase = await createClient();
  if (!supabase) return { included: new Set<string>(), excluded: new Set<string>() };
  const [inc, exc] = await Promise.all([
    supabase.from("calendar_inclusions").select("club_event_id"),
    supabase.from("calendar_exclusions").select("club_event_id"),
  ]);
  return {
    included: new Set<string>((inc.data ?? []).map((r: Row) => r.club_event_id)),
    excluded: new Set<string>((exc.data ?? []).map((r: Row) => r.club_event_id)),
  };
});

export async function getRecentViews(limit = 5): Promise<string[]> {
  const supabase = await createClient();
  if (!supabase) return [];
  const { data } = await supabase.from("club_views").select("club_id").order("viewed_at", { ascending: false }).limit(limit);
  return (data ?? []).map((r: Row) => r.club_id);
}

/** Calendar items for the session user in [from, to) via the get_user_calendar RPC (Part 10.5). */
export async function getCalendar(from: Date, to: Date): Promise<CalendarItem[]> {
  const supabase = await createClient();
  if (!supabase) return [];
  const { data, error } = await supabase.rpc("get_user_calendar", { p_from: from.toISOString(), p_to: to.toISOString() });
  // Older connected projects may not have the calendar RPC yet. Compute the
  // same result from the user's RLS-protected tables until migrations are applied.
  if (error) {
    const userId = (await supabase.auth.getUser()).data.user?.id;
    return userId ? computeUserCalendar(supabase, userId, from, to) : [];
  }
  const rows = (data ?? []) as Row[];
  const clubIds = [...new Set(rows.map((r) => r.club_id).filter(Boolean))];
  const clubs = new Map<string, { name: string; slug: string }>();
  if (clubIds.length) {
    const { data: c } = await supabase.from("clubs").select("id, name, slug").in("id", clubIds);
    for (const r of (c ?? []) as Row[]) clubs.set(r.id, { name: r.name, slug: r.slug });
  }
  return rows.map((r) => toCalendarItem(r, clubs));
}

export function toCalendarItem(r: Row, clubs: Map<string, { name: string; slug: string }>): CalendarItem {
  const club = r.club_id ? clubs.get(r.club_id) : undefined;
  return {
    key: `${r.kind}-${r.source_id}`,
    kind: r.kind,
    sourceId: r.source_id,
    type: r.type,
    title: r.kind === "deadline" && club ? `${club.name} application` : r.title,
    startsAt: r.starts_at,
    endsAt: r.ends_at ?? null,
    allDay: r.all_day ?? false,
    location: r.location ?? null,
    url: r.url ?? null,
    description: r.description ?? null,
    clubId: r.club_id ?? null,
    clubName: club?.name ?? null,
    clubSlug: club?.slug ?? null,
    inclusion: r.inclusion ?? undefined,
  };
}

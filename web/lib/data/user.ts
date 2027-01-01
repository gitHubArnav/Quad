import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { supportedGoals } from "@/lib/taxonomy";
import { computeUserCalendar } from "@/lib/data/calendar";
import { zonedParts } from "@/lib/dates";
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
    avatarUrl: r.avatar_url ?? null,
    role: r.role,
    year: r.year ?? null,
    majors: r.majors ?? [],
    minors: r.minors ?? [],
    undeclared: r.undeclared,
    interests: r.interests ?? [],
    goals: supportedGoals(r.goals ?? []),
    hoursBucket: r.hours_bucket ?? null,
    availableDays: r.available_days ?? [],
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
    pipeline: r.pipeline === "open" ? "open" : "application",
    applicationSubmitted: Boolean(r.application_submitted),
    trackNames: r.track_names ?? [],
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
  const rows = data ?? [];
  if (!rows.length) return [];
  const clubIds = [...new Set(rows.map((row: Row) => String(row.club_id)))];
  const { data: submittedApplications } = await supabase
    .from("club_applications")
    .select("*")
    .in("club_id", clubIds)
    .eq("status", "submitted");
  const submittedClubIds = new Set((submittedApplications ?? []).map((application) => String(application.club_id)));
  const trackIds = [...new Set((submittedApplications ?? []).flatMap((a: Row) => a.track_ids ?? []))];
  const { data: tracks } = trackIds.length ? await supabase.from("club_recruitment_tracks").select("id, name").in("id", trackIds) : { data: [] };
  const names = new Map((tracks ?? []).map((t: Row) => [String(t.id), String(t.name)]));
  const tracksByClub = new Map((submittedApplications ?? []).map((a: Row) => [String(a.club_id), (a.track_ids ?? []).map((id: string) => names.get(id)).filter(Boolean)]));
  return rows.map((row: Row) => mapEntry({ ...row, application_submitted: submittedClubIds.has(String(row.club_id)), track_names: tracksByClub.get(String(row.club_id)) ?? [] }));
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

/** Calendar items for the session user in [from, to), computed from current tracked-club data. */
export async function getCalendar(from: Date, to: Date): Promise<CalendarItem[]> {
  const supabase = await createClient();
  if (!supabase) return [];
  const userId = (await supabase.auth.getUser()).data.user?.id;
  return userId ? computeUserCalendar(supabase, userId, from, to) : [];
}

export function toCalendarItem(r: Row, clubs: Map<string, { name: string; slug: string }>): CalendarItem {
  const club = r.club_id ? clubs.get(r.club_id) : undefined;
  const startsAt = String(r.starts_at);
  const eventType = r.type as CalendarItem["type"];
  const isUndatedTime = r.kind === "club_event" && eventType !== "deadline" && (() => {
    const parts = zonedParts(startsAt);
    return parts.hour === 0 && parts.minute === 0 && parts.second === 0;
  })();
  return {
    key: `${r.kind}-${r.source_id}`,
    kind: r.kind,
    sourceId: r.source_id,
    type: eventType,
    title: r.kind === "deadline" && club ? `${club.name} application` : r.title,
    startsAt,
    endsAt: r.ends_at ?? null,
    allDay: Boolean(r.all_day) || isUndatedTime,
    location: r.location ?? null,
    url: r.url ?? null,
    description: r.description ?? null,
    clubId: r.club_id ?? null,
    clubName: club?.name ?? null,
    clubSlug: club?.slug ?? null,
    inclusion: r.inclusion ?? undefined,
  };
}

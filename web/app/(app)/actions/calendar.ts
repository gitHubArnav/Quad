"use server";
import { refresh } from "next/cache";
import { z } from "zod";
import { fail, ok, requireUser, scheduleCalendarSync } from "@/lib/actions";
import { firstError, personalEventSchema, uuid } from "@/lib/validation";
import type { ActionResult } from "@/lib/types";

async function eventToggle(table: "calendar_inclusions" | "calendar_exclusions", eventIds: string[], add: boolean): Promise<ActionResult<{ count: number }>> {
  if (!eventIds.length || !eventIds.every((id) => uuid.safeParse(id).success)) return fail("Invalid event.");
  const s = await requireUser();
  if ("error" in s) return fail(s.error);
  const { error } = add
    ? await s.supabase.from(table).upsert(eventIds.map((id) => ({ user_id: s.user.id, club_event_id: id })), { onConflict: "user_id,club_event_id" })
    : await s.supabase.from(table).delete().eq("user_id", s.user.id).in("club_event_id", eventIds);
  if (error) return fail(error.message);
  scheduleCalendarSync(s.user.id);
  refresh();
  return ok({ count: eventIds.length });
}

export async function addClubEventToCalendar(eventIds: string | string[]) {
  const ids = Array.isArray(eventIds) ? eventIds : [eventIds];
  // Adding an event the user previously hid should also unhide it.
  await eventToggle("calendar_exclusions", ids, false);
  return eventToggle("calendar_inclusions", ids, true);
}

export async function removeClubEventFromCalendar(eventId: string) {
  return eventToggle("calendar_inclusions", [eventId], false);
}

export async function hideAutoEvent(eventId: string, hide = true) {
  return eventToggle("calendar_exclusions", [eventId], hide);
}

type EventInput = z.input<typeof personalEventSchema>;

function toRow(v: z.output<typeof personalEventSchema>) {
  return {
    title: v.title,
    type: v.type,
    club_id: v.clubId ?? null,
    starts_at: v.startsAt,
    ends_at: v.endsAt ?? null,
    all_day: v.allDay,
    location: v.location || null,
    notes: v.notes || null,
    reminder_minutes: v.reminderMinutes ?? null,
  };
}

/** If linked to a tracked club and the type is coffee chat/interview, keep the tracker key date in step. */
async function syncTrackerKeyDate(s: Exclude<Awaited<ReturnType<typeof requireUser>>, { error: string }>, v: z.output<typeof personalEventSchema>, eventId: string) {
  if (!v.clubId || (v.type !== "coffee_chat" && v.type !== "interview")) return;
  const { data: entry } = await s.supabase.from("tracker_entries").select("id").eq("club_id", v.clubId).eq("user_id", s.user.id).maybeSingle();
  if (!entry) return;
  const field = v.type === "coffee_chat" ? "coffee_chat_at" : "interview_at";
  await s.supabase.from("tracker_entries").update({ [field]: v.startsAt }).eq("id", entry.id);
  await s.supabase.from("personal_events").update({ entry_id: entry.id }).eq("id", eventId);
}

export async function createPersonalEvent(input: EventInput): Promise<ActionResult<{ id: string }>> {
  const parsed = personalEventSchema.safeParse(input);
  if (!parsed.success) return fail(firstError(parsed.error));
  const s = await requireUser();
  if ("error" in s) return fail(s.error);
  const { data, error } = await s.supabase
    .from("personal_events")
    .insert({ user_id: s.user.id, ...toRow(parsed.data) })
    .select("id")
    .single();
  if (error || !data) return fail(error?.message ?? "Couldn't save the event.");
  if (parsed.data.reminderMinutes !== null && parsed.data.reminderMinutes !== undefined && !parsed.data.allDay) {
    await s.supabase.from("reminders").insert({
      user_id: s.user.id,
      personal_event_id: data.id,
      text: parsed.data.title,
      remind_at: new Date(new Date(parsed.data.startsAt).getTime() - parsed.data.reminderMinutes * 60_000).toISOString(),
    });
  }
  await syncTrackerKeyDate(s, parsed.data, data.id);
  scheduleCalendarSync(s.user.id);
  refresh();
  return ok({ id: data.id });
}

export async function updatePersonalEvent(input: EventInput): Promise<ActionResult> {
  const parsed = personalEventSchema.safeParse(input);
  if (!parsed.success) return fail(firstError(parsed.error));
  if (!parsed.data.id) return fail("Missing event.");
  const s = await requireUser();
  if ("error" in s) return fail(s.error);
  const { error } = await s.supabase.from("personal_events").update(toRow(parsed.data)).eq("id", parsed.data.id);
  if (error) return fail(error.message);
  await s.supabase.from("reminders").delete().eq("personal_event_id", parsed.data.id);
  if (parsed.data.reminderMinutes !== null && parsed.data.reminderMinutes !== undefined && !parsed.data.allDay) {
    await s.supabase.from("reminders").insert({
      user_id: s.user.id,
      personal_event_id: parsed.data.id,
      text: parsed.data.title,
      remind_at: new Date(new Date(parsed.data.startsAt).getTime() - parsed.data.reminderMinutes * 60_000).toISOString(),
    });
  }
  await syncTrackerKeyDate(s, parsed.data, parsed.data.id);
  scheduleCalendarSync(s.user.id);
  refresh();
  return ok(null);
}

export async function deletePersonalEvent(id: string): Promise<ActionResult> {
  if (!uuid.safeParse(id).success) return fail("Invalid event.");
  const s = await requireUser();
  if ("error" in s) return fail(s.error);
  const { error } = await s.supabase.from("personal_events").delete().eq("id", id);
  if (error) return fail(error.message);
  scheduleCalendarSync(s.user.id);
  refresh();
  return ok(null);
}

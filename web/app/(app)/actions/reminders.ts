"use server";
import { refresh } from "next/cache";
import { z } from "zod";
import { fail, ok, requireUser, scheduleCalendarSync } from "@/lib/actions";
import { firstError, reminderSchema, reminderUpdateSchema, uuid } from "@/lib/validation";
import type { ActionResult } from "@/lib/types";

export async function createReminder(input: z.input<typeof reminderSchema>): Promise<ActionResult<{ id: string }>> {
  const parsed = reminderSchema.safeParse(input);
  if (!parsed.success) return fail(firstError(parsed.error));
  const s = await requireUser();
  if ("error" in s) return fail(s.error);
  const v = parsed.data;
  const { data, error } = await s.supabase
    .from("reminders")
    .insert({
      user_id: s.user.id,
      entry_id: v.entryId ?? null,
      personal_event_id: v.personalEventId ?? null,
      text: v.text,
      remind_at: v.remindAt,
      relative_to: v.relativeTo ?? null,
      offset_minutes: v.offsetMinutes ?? null,
    })
    .select("id")
    .single();
  if (error || !data) return fail(error?.message ?? "Couldn't save the reminder.");
  scheduleCalendarSync(s.user.id);
  refresh();
  return ok({ id: data.id });
}

export async function updateReminder(input: z.input<typeof reminderUpdateSchema>): Promise<ActionResult> {
  const parsed = reminderUpdateSchema.safeParse(input);
  if (!parsed.success) return fail(firstError(parsed.error));
  const s = await requireUser();
  if ("error" in s) return fail(s.error);
  const patch: Record<string, unknown> = {};
  if (parsed.data.text) patch.text = parsed.data.text;
  if (parsed.data.remindAt) {
    patch.remind_at = parsed.data.remindAt;
    patch.relative_to = null;
    patch.offset_minutes = null;
  }
  const { error } = await s.supabase.from("reminders").update(patch).eq("id", parsed.data.id);
  if (error) return fail(error.message);
  scheduleCalendarSync(s.user.id);
  refresh();
  return ok(null);
}

export async function deleteReminder(id: string): Promise<ActionResult> {
  if (!uuid.safeParse(id).success) return fail("Invalid reminder.");
  const s = await requireUser();
  if ("error" in s) return fail(s.error);
  const { error } = await s.supabase.from("reminders").delete().eq("id", id);
  if (error) return fail(error.message);
  scheduleCalendarSync(s.user.id);
  refresh();
  return ok(null);
}

export async function toggleReminderDone(id: string, done: boolean): Promise<ActionResult> {
  if (!uuid.safeParse(id).success) return fail("Invalid reminder.");
  const s = await requireUser();
  if ("error" in s) return fail(s.error);
  const { error } = await s.supabase.from("reminders").update({ done }).eq("id", id);
  if (error) return fail(error.message);
  scheduleCalendarSync(s.user.id);
  refresh();
  return ok(null);
}

"use server";
import { refresh } from "next/cache";
import { z } from "zod";
import { fail, ok, requireUser, scheduleCalendarSync } from "@/lib/actions";
import { firstError, keyDateSchema, reorderSchema, setStatusSchema, trackSchema, uuid } from "@/lib/validation";
import type { ActionResult, Pipeline, TrackerStatus } from "@/lib/types";

/** Track a club: creates the entry (Interested) and saves the club (Part 10.1). */
export async function trackClub(input: { clubId: string; pipeline?: Pipeline; status?: TrackerStatus }): Promise<ActionResult<{ entryId: string }>> {
  const parsed = trackSchema.safeParse(input);
  if (!parsed.success) return fail(firstError(parsed.error));
  const s = await requireUser();
  if ("error" in s) return fail(s.error);
  const { clubId } = parsed.data;
  let pipeline = parsed.data.pipeline;
  if (!pipeline) {
    const { data: club } = await s.supabase.from("clubs").select("selectivity").eq("id", clubId).maybeSingle();
    pipeline = club?.selectivity === "open" ? "open" : "application";
  }
  // Application entries always begin at Interested. Submission and club
  // decisions advance them from the application workflow, never from the client.
  const status = pipeline === "application" ? "interested" : ((parsed.data.status as TrackerStatus | undefined) ?? "interested");
  const { data: existing } = await s.supabase.from("tracker_entries").select("id").eq("user_id", s.user.id).eq("club_id", clubId).maybeSingle();
  let entry = existing;
  if (!entry) {
    const { data: created, error } = await s.supabase
      .from("tracker_entries")
      .insert({ user_id: s.user.id, club_id: clubId, pipeline, status, result_outcome: null })
      .select("id")
      .single();
    if (error || !created) return fail(error?.message ?? "Couldn't track this club.");
    entry = created;
    await s.supabase.from("tracker_status_history").insert({ entry_id: entry.id, from_status: null, to_status: status });
  }
  await s.supabase
    .from("user_clubs")
    .upsert({ user_id: s.user.id, club_id: clubId, saved: true, saved_at: new Date().toISOString() }, { onConflict: "user_id,club_id" });
  scheduleCalendarSync(s.user.id);
  refresh();
  return ok({ entryId: entry.id });
}

/** Stop tracking: deletes the entry (notes and reminders cascade). The club stays saved. */
export async function untrackClub(entryId: string): Promise<ActionResult> {
  if (!uuid.safeParse(entryId).success) return fail("Invalid entry.");
  const s = await requireUser();
  if ("error" in s) return fail(s.error);
  const { error } = await s.supabase.from("tracker_entries").delete().eq("id", entryId).eq("user_id", s.user.id);
  if (error) return fail(error.message);
  scheduleCalendarSync(s.user.id);
  refresh();
  return ok(null);
}

export async function setStatus(input: z.input<typeof setStatusSchema>): Promise<ActionResult> {
  const parsed = setStatusSchema.safeParse(input);
  if (!parsed.success) return fail(firstError(parsed.error));
  const s = await requireUser();
  if ("error" in s) return fail(s.error);
  const { entryId, status, outcome } = parsed.data;
  const { data: current } = await s.supabase.from("tracker_entries").select("status, pipeline").eq("id", entryId).eq("user_id", s.user.id).maybeSingle();
  if (!current) return fail("This entry no longer exists.");
  if (current.pipeline === "application") return fail("Application stages are updated by the club after you submit.");
  const validForPipeline =
    current.pipeline === "application"
      ? ["interested", "applied", "coffee_chat", "interview", "result"].includes(status)
      : ["interested", "attended", "member", "result"].includes(status);
  if (!validForPipeline) return fail("That stage doesn't apply to this club.");
  const { error } = await s.supabase
    .from("tracker_entries")
    .update({ status, result_outcome: status === "result" ? outcome : null })
    .eq("id", entryId);
  if (error) return fail(error.message);
  await s.supabase
    .from("tracker_status_history")
    .insert({ entry_id: entryId, from_status: current.status, to_status: status, outcome: status === "result" ? outcome : null });
  refresh();
  return ok(null);
}

export async function reorderEntry(input: { entryId: string; position: number }): Promise<ActionResult> {
  const parsed = reorderSchema.safeParse(input);
  if (!parsed.success) return fail(firstError(parsed.error));
  const s = await requireUser();
  if ("error" in s) return fail(s.error);
  const { error } = await s.supabase.from("tracker_entries").update({ position: parsed.data.position }).eq("id", parsed.data.entryId);
  if (error) return fail(error.message);
  return ok(null);
}

/**
 * Set a coffee chat or interview time. Creates or updates a linked personal event of the
 * matching type so it appears on the calendar and syncs to Google (Part 8.9).
 */
export async function setKeyDate(input: { entryId: string; field: "coffee_chat_at" | "interview_at"; value: string | null }): Promise<ActionResult> {
  const parsed = keyDateSchema.safeParse(input);
  if (!parsed.success) return fail(firstError(parsed.error));
  const s = await requireUser();
  if ("error" in s) return fail(s.error);
  const { entryId, field, value } = parsed.data;
  const { data: entry } = await s.supabase.from("tracker_entries").select("id, club_id, clubs(name)").eq("id", entryId).maybeSingle();
  if (!entry) return fail("This entry no longer exists.");
  const { error } = await s.supabase.from("tracker_entries").update({ [field]: value }).eq("id", entryId);
  if (error) return fail(error.message);
  const type = field === "coffee_chat_at" ? "coffee_chat" : "interview";
  const { data: existing } = await s.supabase.from("personal_events").select("id").eq("entry_id", entryId).eq("type", type).maybeSingle();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const clubName = (entry as any).clubs?.name ?? "Club";
  if (value) {
    const startsAt = new Date(value);
    const record = {
      user_id: s.user.id,
      club_id: entry.club_id,
      entry_id: entryId,
      type,
      title: `${type === "coffee_chat" ? "Coffee chat" : "Interview"} · ${clubName}`,
      starts_at: startsAt.toISOString(),
      ends_at: new Date(startsAt.getTime() + (type === "coffee_chat" ? 30 : 60) * 60_000).toISOString(),
      all_day: false,
      reminder_minutes: 30,
    };
    if (existing) await s.supabase.from("personal_events").update(record).eq("id", existing.id);
    else await s.supabase.from("personal_events").insert(record);
  } else if (existing) {
    await s.supabase.from("personal_events").delete().eq("id", existing.id);
  }
  scheduleCalendarSync(s.user.id);
  refresh();
  return ok(null);
}

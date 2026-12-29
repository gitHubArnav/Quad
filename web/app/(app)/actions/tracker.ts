"use server";
import { refresh } from "next/cache";
import { z } from "zod";
import { fail, ok, requireUser, scheduleCalendarSync } from "@/lib/actions";
import { usesQuadApplicantPortal } from "@/lib/application-clubs";
import { firstError, keyDateSchema, reorderSchema, setStatusSchema, trackSchema, uuid } from "@/lib/validation";
import type { ActionResult, ResultOutcome, TrackerStatus } from "@/lib/types";

/** Track a club: creates the entry (Interested) and saves the club (Part 10.1). */
export async function trackClub(input: { clubId: string }): Promise<ActionResult<{ entryId: string }>> {
  const parsed = trackSchema.safeParse(input);
  if (!parsed.success) return fail(firstError(parsed.error));
  const s = await requireUser();
  if ("error" in s) return fail(s.error);
  const { clubId } = parsed.data;
  const { data: club } = await s.supabase.from("clubs").select("name").eq("id", clubId).maybeSingle();
  // Quad portal entries begin at Interested unless a submitted application
  // already supplies the club-controlled stage.
  const status = "interested" as const;
  const [{ data: existing }, { data: application }] = await Promise.all([
    s.supabase.from("tracker_entries").select("id").eq("user_id", s.user.id).eq("club_id", clubId).maybeSingle(),
    s.supabase.from("club_applications").select("status, review_status").eq("user_id", s.user.id).eq("club_id", clubId).eq("status", "submitted").maybeSingle(),
  ]);
  const pipeline = application || usesQuadApplicantPortal(club?.name) ? "application" : "open";
  let entry = existing;
  if (!entry) {
    let entryStatus: TrackerStatus = application ? "applied" : status;
    let resultOutcome: ResultOutcome | null = null;
    const decision = String(application?.review_status ?? "applied");
    if (decision === "coffee_chat" || decision === "interview") entryStatus = decision;
    else if (decision === "accepted" || decision === "waitlisted" || decision === "rejected" || decision === "withdrawn") {
      entryStatus = "result";
      resultOutcome = decision;
    }
    const { data: created, error } = await s.supabase
      .from("tracker_entries")
      .insert({ user_id: s.user.id, club_id: clubId, pipeline, status: entryStatus, result_outcome: resultOutcome })
      .select("id")
      .single();
    if (error || !created) return fail(error?.message ?? "Couldn't track this club.");
    entry = created;
    const { error: historyError } = await s.supabase.from("tracker_status_history").insert({ entry_id: entry.id, from_status: null, to_status: entryStatus, outcome: resultOutcome });
    if (historyError) return fail(historyError.message);
  }
  const { error: saveError } = await s.supabase
    .from("user_clubs")
    .upsert({ user_id: s.user.id, club_id: clubId, saved: true, saved_at: new Date().toISOString() }, { onConflict: "user_id,club_id" });
  if (saveError) return fail(saveError.message);
  scheduleCalendarSync(s.user.id);
  refresh();
  return ok({ entryId: entry.id });
}

/** Stop tracking: deletes the entry (notes and reminders cascade). The club stays saved. */
export async function untrackClub(entryId: string): Promise<ActionResult> {
  if (!uuid.safeParse(entryId).success) return fail("Invalid entry.");
  const s = await requireUser();
  if ("error" in s) return fail(s.error);
  const { data: entry, error: entryError } = await s.supabase
    .from("tracker_entries")
    .select("club_id")
    .eq("id", entryId)
    .eq("user_id", s.user.id)
    .maybeSingle();
  if (entryError) return fail(entryError.message);
  if (!entry) return fail("This entry no longer exists.");
  const { data: submittedApplication, error: applicationError } = await s.supabase
    .from("club_applications")
    .select("id")
    .eq("user_id", s.user.id)
    .eq("club_id", entry.club_id)
    .eq("status", "submitted")
    .maybeSingle();
  if (applicationError) return fail(applicationError.message);
  if (submittedApplication) return fail("Submitted applications stay in your tracker. The club controls their stage updates.");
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
  if (!( ["interested", "applied", "coffee_chat", "interview", "result"] as string[]).includes(status)) return fail("That stage doesn't apply to an application.");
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

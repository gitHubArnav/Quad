"use server";
import { refresh } from "next/cache";
import { clubIdSchema, firstError } from "@/lib/validation";
import { fail, ok, requireUser, scheduleCalendarSync } from "@/lib/actions";
import type { ActionResult } from "@/lib/types";

async function upsertUserClub(clubId: unknown, values: Record<string, unknown>): Promise<ActionResult> {
  const parsed = clubIdSchema.safeParse({ clubId });
  if (!parsed.success) return fail(firstError(parsed.error));
  const s = await requireUser();
  if ("error" in s) return fail(s.error);
  const { error } = await s.supabase
    .from("user_clubs")
    .upsert({ user_id: s.user.id, club_id: parsed.data.clubId, ...values }, { onConflict: "user_id,club_id" });
  if (error) return fail(error.message);
  refresh();
  return ok(null);
}

export async function saveClub(clubId: string) {
  return upsertUserClub(clubId, { saved: true, saved_at: new Date().toISOString() });
}

/** Unsave. When the club is tracked, pass stopTracking=true to also delete the tracker entry. */
export async function unsaveClub(clubId: string, stopTracking = false): Promise<ActionResult> {
  const s = await requireUser();
  if ("error" in s) return fail(s.error);
  if (stopTracking) {
    const { data: submittedApplication, error: applicationError } = await s.supabase
      .from("club_applications")
      .select("id")
      .eq("user_id", s.user.id)
      .eq("club_id", clubId)
      .eq("status", "submitted")
      .maybeSingle();
    if (applicationError) return fail(applicationError.message);
    if (submittedApplication) return fail("Submitted applications stay in your tracker. The club controls their stage updates.");
    await s.supabase.from("tracker_entries").delete().eq("club_id", clubId).eq("user_id", s.user.id);
    scheduleCalendarSync(s.user.id);
  }
  return upsertUserClub(clubId, { saved: false, saved_at: null });
}

export async function dismissClub(clubId: string) {
  return upsertUserClub(clubId, { dismissed: true, dismissed_at: new Date().toISOString() });
}

export async function undismissClub(clubId: string) {
  return upsertUserClub(clubId, { dismissed: false, dismissed_at: null });
}

/** Fire-and-forget view log for "Recently viewed". */
export async function logClubView(clubId: string): Promise<ActionResult> {
  const parsed = clubIdSchema.safeParse({ clubId });
  if (!parsed.success) return fail(firstError(parsed.error));
  const s = await requireUser();
  if ("error" in s) return ok(null);
  await s.supabase
    .from("club_views")
    .upsert({ user_id: s.user.id, club_id: parsed.data.clubId, viewed_at: new Date().toISOString() }, { onConflict: "user_id,club_id" });
  return ok(null);
}

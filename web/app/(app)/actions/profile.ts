"use server";
import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { fail, ok, requireUser, scheduleCalendarSync } from "@/lib/actions";
import { createAdminClient } from "@/lib/supabase/admin";
import { revokeToken } from "@/lib/google/oauth";
import { decrypt } from "@/lib/google/crypto";
import { firstError, onboardingStepSchema, profileSectionSchema } from "@/lib/validation";
import type { ActionResult } from "@/lib/types";

type ProfileInput = z.input<typeof profileSectionSchema>;
const PROFILE_PHOTO_EXTENSIONS = new Set(["jpg", "png", "webp"]);

function toColumns(v: z.output<typeof profileSectionSchema>): Record<string, unknown> {
  const map: Record<string, string> = {
    displayName: "display_name",
    year: "year",
    majors: "majors",
    minors: "minors",
    undeclared: "undeclared",
    interests: "interests",
    goals: "goals",
    hoursBucket: "hours_bucket",
    availableDays: "available_days",
    autoAddTrackedEvents: "auto_add_tracked_events",
    googleIncludeReminders: "google_include_reminders",
    emailReminders: "email_reminders",
    dailyDigest: "daily_digest",
  };
  const out: Record<string, unknown> = {};
  for (const [k, v2] of Object.entries(v)) if (v2 !== undefined && map[k]) out[map[k]] = v2;
  return out;
}

export async function updateProfileSection(input: ProfileInput): Promise<ActionResult> {
  const parsed = profileSectionSchema.safeParse(input);
  if (!parsed.success) return fail(firstError(parsed.error));
  const s = await requireUser();
  if ("error" in s) return fail(s.error);
  const { error } = await s.supabase.from("profiles").update(toColumns(parsed.data)).eq("id", s.user.id);
  if (error) return fail(error.message);
  updateTag(`recs:${s.user.id}`);
  if (parsed.data.autoAddTrackedEvents !== undefined || parsed.data.googleIncludeReminders !== undefined) scheduleCalendarSync(s.user.id);
  refresh();
  return ok(null);
}

export async function saveProfilePhoto(extension: string): Promise<ActionResult<{ url: string }>> {
  if (!PROFILE_PHOTO_EXTENSIONS.has(extension)) return fail("Upload a JPG, PNG, or WebP image.");
  const s = await requireUser();
  if ("error" in s) return fail(s.error);
  const path = `${s.user.id}/avatar.${extension}`;
  const publicUrl = s.supabase.storage.from("profile-avatars").getPublicUrl(path).data.publicUrl;
  const url = `${publicUrl}?v=${Date.now()}`;
  const { error } = await s.supabase.from("profiles").update({ avatar_url: url }).eq("id", s.user.id);
  if (error) return fail("Couldn't save your photo. Try again.");
  refresh();
  return ok({ url });
}

export async function completeOnboardingStep(input: z.input<typeof onboardingStepSchema>): Promise<ActionResult> {
  const parsed = onboardingStepSchema.safeParse(input);
  if (!parsed.success) return fail(firstError(parsed.error));
  const s = await requireUser();
  if ("error" in s) return fail(s.error);
  const { step, values, complete } = parsed.data;
  const cols: Record<string, unknown> = { ...toColumns(values), onboarding_step: Math.min(step + 1, 6) };
  if (complete) cols.onboarding_completed_at = new Date().toISOString();
  const { error } = await s.supabase.from("profiles").update(cols).eq("id", s.user.id);
  if (error) return fail(error.message);
  updateTag(`recs:${s.user.id}`);
  return ok(null);
}

/** Store a UI dismissal in profiles.preferences (e.g. hide the Google CTA for 30 days). */
export async function setPreference(key: "hideGoogleCtaUntil" | "legacyBannerDismissed", value: string | boolean): Promise<ActionResult> {
  const s = await requireUser();
  if ("error" in s) return fail(s.error);
  const { data } = await s.supabase.from("profiles").select("preferences").eq("id", s.user.id).maybeSingle();
  const preferences = { ...((data?.preferences as Record<string, unknown>) ?? {}), [key]: value };
  const { error } = await s.supabase.from("profiles").update({ preferences }).eq("id", s.user.id);
  if (error) return fail(error.message);
  refresh();
  return ok(null);
}

export async function resetDismissals(): Promise<ActionResult<{ count: number }>> {
  const s = await requireUser();
  if ("error" in s) return fail(s.error);
  const { data, error } = await s.supabase
    .from("user_clubs")
    .update({ dismissed: false, dismissed_at: null })
    .eq("user_id", s.user.id)
    .eq("dismissed", true)
    .select("club_id");
  if (error) return fail(error.message);
  updateTag(`recs:${s.user.id}`);
  refresh();
  return ok({ count: data?.length ?? 0 });
}

export async function rotateIcsToken(): Promise<ActionResult<{ token: string }>> {
  const s = await requireUser();
  if ("error" in s) return fail(s.error);
  const { data, error } = await s.supabase.rpc("rotate_ics_token");
  if (error || !data) return fail(error?.message ?? "Couldn't reset the link.");
  refresh();
  return ok({ token: data as string });
}

export async function signOut(scope: "local" | "global" = "local"): Promise<ActionResult> {
  const s = await requireUser();
  if ("error" in s) return ok(null);
  await s.supabase.auth.signOut({ scope });
  return ok(null);
}

/**
 * Delete account: revokes Google, deletes all user rows (cascade from profiles) and the
 * Supabase auth user with the service role, then signs out.
 */
export async function deleteAccount(confirmation: string): Promise<ActionResult> {
  if (confirmation.trim().toLowerCase() !== "delete") return fail('Type "delete" to confirm.');
  const s = await requireUser();
  if ("error" in s) return fail(s.error);
  const admin = createAdminClient();
  if (!admin) return fail("Account deletion isn't configured on this server.");
  const userId = s.user.id;
  const { data: conn } = await admin.from("google_connections").select("refresh_token_enc").eq("user_id", userId).maybeSingle();
  if (conn?.refresh_token_enc) {
    try {
      await revokeToken(decrypt(conn.refresh_token_enc));
    } catch {
      // Token already invalid; the connection row is deleted below anyway.
    }
  }
  const [{ data: applications, error: applicationsError }, { data: documents, error: documentsError }, { data: profile, error: profileError }] = await Promise.all([
    admin.from("club_applications").select("id").eq("user_id", userId),
    admin.from("student_resume_documents").select("storage_path").eq("user_id", userId),
    admin.from("profiles").select("avatar_url").eq("id", userId).maybeSingle(),
  ]);
  if (applicationsError || documentsError || profileError) return fail("Your account data could not be prepared for deletion. Nothing was deleted; please try again.");
  const applicationIds = (applications ?? []).map((row) => String(row.id));
  const { data: files, error: filesError } = applicationIds.length
    ? await admin.from("club_application_files").select("storage_path").in("application_id", applicationIds)
    : { data: [], error: null };
  if (filesError) return fail("Your application files could not be prepared for deletion. Nothing was deleted; please try again.");

  const applicationPaths = [...new Set([
    ...(files ?? []).map((row) => String(row.storage_path)),
    ...applicationIds.flatMap((id) => [`${userId}/${id}/resume.pdf`, `${userId}/${id}/resume.docx`]),
  ].filter(Boolean))];
  const documentPaths = [...new Set((documents ?? []).map((row) => String(row.storage_path)).filter(Boolean))];
  if (applicationPaths.length) {
    const { error } = await admin.storage.from("application-resumes").remove(applicationPaths);
    if (error) return fail("Application resume cleanup was incomplete. Your account is still active; please retry or contact Quad support.");
  }
  if (documentPaths.length) {
    const { error } = await admin.storage.from("student-documents").remove(documentPaths);
    if (error) return fail("Saved resume cleanup was incomplete. Your account is still active; please retry or contact Quad support.");
  }
  const avatarPaths = ["jpg", "png", "webp"].map((extension) => `${userId}/avatar.${extension}`);
  const { error: avatarError } = await admin.storage.from("profile-avatars").remove(avatarPaths);
  if (avatarError) return fail("Profile photo cleanup was incomplete. Your account is still active; please retry or contact Quad support.");
  if (applicationIds.length) {
    const idList = applicationIds.join(",");
    const { error: matchupError } = await admin.from("club_application_elo_matchups").delete().or(`left_application_id.in.(${idList}),right_application_id.in.(${idList})`);
    if (matchupError) return fail("Application review cleanup was incomplete. Your account is still active; please retry or contact Quad support.");
    for (const table of ["club_interview_bookings", "club_application_reviews", "club_application_answers", "club_application_files", "club_application_elo_ratings"] as const) {
      const { error } = await admin.from(table).delete().in("application_id", applicationIds);
      if (error) return fail("Application cleanup was incomplete. Your account is still active; please retry or contact Quad support.");
    }
    const { error } = await admin.from("club_applications").delete().eq("user_id", userId);
    if (error) return fail("Your applications could not be deleted. Please try again or contact Quad support.");
  }
  const { error: documentsDeleteError } = await admin.from("student_resume_documents").delete().eq("user_id", userId);
  if (documentsDeleteError) return fail("Saved resume cleanup was incomplete. Your account is still active; please retry or contact Quad support.");
  const { error: delProfileError } = await admin.from("profiles").delete().eq("id", userId);
  if (delProfileError) return fail(delProfileError.message);
  const { error: delUserError } = await admin.auth.admin.deleteUser(userId);
  if (delUserError) return fail(delUserError.message);
  await s.supabase.auth.signOut();
  return ok(null);
}

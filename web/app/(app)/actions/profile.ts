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
const PROFILE_PHOTO_TYPES = new Map([["image/jpeg", "jpg"], ["image/png", "png"], ["image/webp", "webp"]]);
const PROFILE_PHOTO_MAX_BYTES = 5 * 1024 * 1024;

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

export async function uploadProfilePhoto(formData: FormData): Promise<ActionResult<{ url: string }>> {
  const s = await requireUser();
  if ("error" in s) return fail(s.error);
  const file = formData.get("photo");
  if (!(file instanceof File) || file.size === 0) return fail("Choose a photo to upload.");
  if (file.size > PROFILE_PHOTO_MAX_BYTES) return fail("Choose an image under 5 MB.");
  const extension = PROFILE_PHOTO_TYPES.get(file.type);
  if (!extension) return fail("Upload a JPG, PNG, or WebP image.");

  const path = `${s.user.id}/avatar.${extension}`;
  const { error: uploadError } = await s.supabase.storage.from("profile-avatars").upload(path, file, {
    contentType: file.type,
    upsert: true,
  });
  if (uploadError) return fail("Couldn't upload your photo. Try again.");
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
  const { error: delProfileError } = await admin.from("profiles").delete().eq("id", userId);
  if (delProfileError) return fail(delProfileError.message);
  const { error: delUserError } = await admin.auth.admin.deleteUser(userId);
  if (delUserError) return fail(delUserError.message);
  await s.supabase.auth.signOut();
  return ok(null);
}

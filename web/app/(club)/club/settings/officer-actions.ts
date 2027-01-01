"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { EMAIL_RE } from "@/lib/env";
import type { ActionResult } from "@/lib/types";

async function authorize(clubId: string) {
  const supabase = await createClient();
  const admin = createAdminClient();
  if (!supabase || !admin) return { ok: false as const, error: "Officer access management is not configured on this server." };
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false as const, error: "Sign in to continue." };
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  const isPlatformAdmin = profile?.role === "admin";
  const { data: assignment } = await supabase.from("club_admins").select("club_id").eq("club_id", clubId).eq("user_id", user.id).maybeSingle();
  if (!assignment && !isPlatformAdmin) return { ok: false as const, error: "You are not assigned to manage this club." };
  return { ok: true as const, supabase, admin, user, isPlatformAdmin };
}

export async function addClubOfficer(clubId: string, rawEmail: string): Promise<ActionResult<{ invited: boolean }>> {
  const access = await authorize(clubId);
  if (!access.ok) return { ok: false, error: access.error };
  const email = rawEmail.trim().toLowerCase();
  if (!EMAIL_RE.test(email)) return { ok: false, error: "Enter a valid email address." };
  const { data: club } = await access.admin.from("clubs").select("id").eq("id", clubId).maybeSingle();
  if (!club) return { ok: false, error: "Choose a club assigned to your account." };

  const { data: profile } = await access.admin.from("profiles").select("id").eq("email", email).maybeSingle();
  if (profile) {
    const { error } = await access.admin.from("club_admins").upsert({ club_id: clubId, user_id: profile.id }, { onConflict: "club_id,user_id", ignoreDuplicates: true });
    if (error) return { ok: false, error: "Could not add that officer. Try again." };
    await access.admin.from("club_officer_invites").delete().eq("club_id", clubId).eq("email", email);
    revalidatePath("/club/settings");
    return { ok: true, data: { invited: false } };
  }

  const { error } = await access.admin.from("club_officer_invites").upsert({ club_id: clubId, email, invited_by: access.user.id }, { onConflict: "club_id,email" });
  if (error) return { ok: false, error: "Could not create the officer invite. Apply the club officer access migration and try again." };
  revalidatePath("/club/settings");
  return { ok: true, data: { invited: true } };
}

export async function removeClubOfficer(clubId: string, userId: string): Promise<ActionResult<null>> {
  const access = await authorize(clubId);
  if (!access.ok) return { ok: false, error: access.error };
  if (!userId) return { ok: false, error: "Choose an officer to remove." };
  const { data: assignments, error: listError } = await access.admin.from("club_admins").select("user_id").eq("club_id", clubId);
  if (listError) return { ok: false, error: "Could not load the club officers." };
  if (assignments?.length === 1 && String(assignments[0].user_id) === userId) return { ok: false, error: "Add another officer before removing the last club account." };
  const { error } = await access.admin.from("club_admins").delete().eq("club_id", clubId).eq("user_id", userId);
  if (error) return { ok: false, error: "Could not remove that officer. Try again." };
  revalidatePath("/club/settings");
  return { ok: true, data: null };
}

export async function removeClubOfficerInvite(clubId: string, email: string): Promise<ActionResult<null>> {
  const access = await authorize(clubId);
  if (!access.ok) return { ok: false, error: access.error };
  const { error } = await access.admin.from("club_officer_invites").delete().eq("club_id", clubId).eq("email", email.toLowerCase());
  if (error) return { ok: false, error: "Could not cancel that invite. Try again." };
  revalidatePath("/club/settings");
  return { ok: true, data: null };
}

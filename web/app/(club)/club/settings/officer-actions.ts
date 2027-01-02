"use server";

import { revalidatePath } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getClubPortalSession } from "@/lib/data/club-portal";
import { EMAIL_RE } from "@/lib/env";
import type { ActionResult } from "@/lib/types";

type AccessRpcResult = { data: unknown; error: { code?: string } | null };

async function manageAccess(supabase: SupabaseClient, args: Record<string, unknown>): Promise<AccessRpcResult> {
  try {
    const client = supabase as unknown as { rpc: (name: string, rpcArgs: Record<string, unknown>) => Promise<AccessRpcResult> };
    return await client.rpc("manage_club_officer_access", args);
  } catch {
    return { data: null, error: { code: "RPC_CALL_FAILED" } };
  }
}

async function authorize(clubId: string) {
  const portal = await getClubPortalSession();
  if (!portal) return { ok: false as const, error: "Sign in to the club workspace." };
  if (!portal.clubIds.includes(clubId)) return { ok: false as const, error: "Choose a club assigned to your account." };
  return { ok: true as const, supabase: portal.supabase, user: portal.user };
}

export async function addClubOfficer(clubId: string, rawEmail: string): Promise<ActionResult<{ invited: boolean }>> {
  const access = await authorize(clubId);
  if (!access.ok) return { ok: false, error: access.error };
  const email = rawEmail.trim().toLowerCase();
  if (!EMAIL_RE.test(email)) return { ok: false, error: "Enter a valid email address." };
  const { data, error } = await manageAccess(access.supabase, { p_club_id: clubId, p_action: "add", p_email: email, p_user_id: null });
  if (error || (data !== "assigned" && data !== "invited")) {
    if (error && ["PGRST202", "42883"].includes(String(error.code))) return { ok: false, error: "Admin access needs a database update. Ask your Quad administrator to apply the latest migration." };
    return { ok: false, error: "Could not add that officer. Refresh and try again." };
  }
  revalidatePath("/club/settings");
  return { ok: true, data: { invited: data === "invited" } };
}

export async function removeClubOfficer(clubId: string, userId: string): Promise<ActionResult<null>> {
  const access = await authorize(clubId);
  if (!access.ok) return { ok: false, error: access.error };
  if (!userId) return { ok: false, error: "Choose an officer to remove." };
  const { data, error } = await manageAccess(access.supabase, { p_club_id: clubId, p_action: "remove", p_email: null, p_user_id: userId });
  if (error || data !== "removed") return { ok: false, error: "Could not remove that officer. Make sure another club officer remains, then try again." };
  revalidatePath("/club/settings");
  return { ok: true, data: null };
}

export async function removeClubOfficerInvite(clubId: string, email: string): Promise<ActionResult<null>> {
  const access = await authorize(clubId);
  if (!access.ok) return { ok: false, error: access.error };
  const { data, error } = await manageAccess(access.supabase, { p_club_id: clubId, p_action: "cancel_invite", p_email: email.toLowerCase(), p_user_id: null });
  if (error || data !== "cancelled") return { ok: false, error: "Could not cancel that invite. Refresh and try again." };
  revalidatePath("/club/settings");
  return { ok: true, data: null };
}

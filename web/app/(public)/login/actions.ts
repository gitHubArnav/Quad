"use server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { env } from "@/lib/env";
import { emailSchema, firstError, otpSchema } from "@/lib/validation";
import type { ActionResult } from "@/lib/types";

async function hasOfficerInvite(email: string) {
  const admin = createAdminClient();
  if (!admin) return false;
  const { data, error } = await admin.from("club_officer_invites").select("club_id").eq("email", email.toLowerCase()).limit(1);
  return !error && Boolean(data?.length);
}

async function isPlatformAdminEmail(email: string) {
  const admin = createAdminClient();
  if (!admin) return false;
  const { data, error } = await admin.from("profiles").select("id").eq("email", email.toLowerCase()).eq("role", "admin").maybeSingle();
  return !error && Boolean(data);
}

async function acceptOfficerInvites(userId: string, email: string) {
  const admin = createAdminClient();
  if (!admin) return false;
  const { data: invites, error } = await admin.from("club_officer_invites").select("club_id").eq("email", email.toLowerCase());
  if (error) return false;
  if (!invites?.length) return true;
  let complete = true;
  for (const invite of invites) {
    const { error: assignmentError } = await admin.from("club_admins").upsert({ club_id: invite.club_id, user_id: userId }, { onConflict: "club_id,user_id", ignoreDuplicates: true });
    if (assignmentError) {
      console.error("Club officer invite could not be accepted", assignmentError.code);
      complete = false;
      continue;
    }
    const { error: deleteError } = await admin.from("club_officer_invites").delete().eq("club_id", invite.club_id).eq("email", email.toLowerCase());
    if (deleteError) complete = false;
  }
  return complete;
}

/** Validate the email on the server before calling Supabase. */
export async function sendCode(email: string, isClub = false, isRegistration = false, displayName = ""): Promise<ActionResult> {
  const parsed = emailSchema.safeParse(email);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
  const safeDisplayName = displayName.trim();
  if (isRegistration && (!safeDisplayName || safeDisplayName.length > 60)) return { ok: false, error: "Enter a name up to 60 characters." };
  const supabase = await createClient();
  if (!supabase) return { ok: false, error: "Sign-in isn't configured on this server." };

  const [invited, platformAdmin] = isClub
    ? await Promise.all([hasOfficerInvite(parsed.data), isPlatformAdminEmail(parsed.data)])
    : [false, false];

  if (isClub) {
    const { data: isRegistered, error: checkError } = await supabase.rpc(
      "is_club_registered",
      { check_email: parsed.data }
    );
    if (checkError && !invited && !platformAdmin) {
      console.error("Club registration check failed", checkError);
      return { ok: false, error: "Something went wrong. Please try again." };
    }
    if (!isRegistered && !invited && !platformAdmin) {
      return { ok: false, error: "Club not registered with Quad" };
    }
  }

  const { error } = await supabase.auth.signInWithOtp({
    email: parsed.data,
    options: {
      shouldCreateUser: isRegistration || invited,
      ...(isRegistration ? { data: { display_name: safeDisplayName } } : {}),
      emailRedirectTo: `${env.siteUrl}/auth/confirm`,
    },
  });
  if (error) {
    console.error("Supabase sign-in email request failed", {
      status: error.status,
      code: error.code,
      name: error.name,
      message: error.message.replace(/https?:\/\/[^\s?]+(?:\?[^\s]*)?/g, "[url]").slice(0, 240),
    });
    if (error.status === 429) return { ok: false, error: "Too many attempts. Wait a minute and try again." };
    const authMessage = error.message.toLowerCase();
    if (!isRegistration && (authMessage.includes("user not found") || authMessage.includes("signups not allowed"))) {
      return { ok: false, error: "Account not created. Create an account first." };
    }
    return { ok: false, error: "Couldn't send the code. Try again." };
  }
  return { ok: true, data: null };
}

export async function verifyCode(email: string, token: string, isClub = false, displayName?: string): Promise<ActionResult<{ onboarded: boolean }>> {
  const parsed = otpSchema.safeParse({ email, token });
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
  const supabase = await createClient();
  if (!supabase) return { ok: false, error: "Sign-in isn't configured on this server." };

  const [invited, platformAdmin] = isClub
    ? await Promise.all([hasOfficerInvite(parsed.data.email), isPlatformAdminEmail(parsed.data.email)])
    : [false, false];

  if (isClub) {
    const { data: isRegistered, error: checkError } = await supabase.rpc(
      "is_club_registered",
      { check_email: parsed.data.email }
    );
    if ((checkError || !isRegistered) && !invited && !platformAdmin) {
      return { ok: false, error: "Club not registered with Quad" };
    }
  }

  const { data, error } = await supabase.auth.verifyOtp({ email: parsed.data.email, token: parsed.data.token, type: "email" });
  if (error || !data.user) {
    if (error?.status === 429) return { ok: false, error: "Too many attempts. Wait a minute and try again." };
    return { ok: false, error: "That code didn't work. Check it or resend." };
  }
  if (isClub && invited && !(await acceptOfficerInvites(data.user.id, parsed.data.email))) {
    return { ok: false, error: "You signed in, but your club access could not be activated yet. Ask the officer who invited you to try again." };
  }
  const cleanName = displayName?.trim().slice(0, 60);
  if (cleanName) {
    const { error: nameError } = await supabase.from("profiles").update({ display_name: cleanName }).eq("id", data.user.id);
    if (nameError) return { ok: false, error: "Your account was created, but we couldn't save your name. Update it in your profile." };
  }
  const { data: profile } = await supabase.from("profiles").select("onboarding_completed_at").eq("id", data.user.id).maybeSingle();
  return { ok: true, data: { onboarded: Boolean(profile?.onboarding_completed_at) } };
}

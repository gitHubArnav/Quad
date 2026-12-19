"use server";
import { createClient } from "@/lib/supabase/server";
import { env } from "@/lib/env";
import { emailSchema, firstError, otpSchema } from "@/lib/validation";
import type { ActionResult } from "@/lib/types";

/** Validate the email on the server before calling Supabase. */
export async function sendCode(email: string, isClub = false): Promise<ActionResult> {
  const parsed = emailSchema.safeParse(email);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
  const supabase = await createClient();
  if (!supabase) return { ok: false, error: "Sign-in isn't configured on this server." };

  if (isClub) {
    const { data: isRegistered, error: checkError } = await supabase.rpc(
      "is_club_registered",
      { check_email: parsed.data }
    );
    if (checkError) {
      console.error("Club registration check failed", checkError);
      return { ok: false, error: "Something went wrong. Please try again." };
    }
    if (!isRegistered) {
      return { ok: false, error: "Club not registered with Quad" };
    }
  }

  // Sign-in must not create accounts implicitly. Registration is handled by
  // the dedicated create-account flow.
  const { data: existingUser, error: lookupError } = await supabase
    .from("profiles")
    .select("id")
    .eq("email", parsed.data)
    .maybeSingle();
  if (lookupError) return { ok: false, error: "Something went wrong. Please try again." };
  if (!existingUser) return { ok: false, error: "Account not created. Create an account first." };

  const { error } = await supabase.auth.signInWithOtp({
    email: parsed.data,
    options: {
      shouldCreateUser: false,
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
    return { ok: false, error: "Couldn't send the code. Try again." };
  }
  return { ok: true, data: null };
}

export async function verifyCode(email: string, token: string, isClub = false): Promise<ActionResult<{ onboarded: boolean }>> {
  const parsed = otpSchema.safeParse({ email, token });
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
  const supabase = await createClient();
  if (!supabase) return { ok: false, error: "Sign-in isn't configured on this server." };

  if (isClub) {
    const { data: isRegistered, error: checkError } = await supabase.rpc(
      "is_club_registered",
      { check_email: parsed.data.email }
    );
    if (checkError || !isRegistered) {
      return { ok: false, error: "Club not registered with Quad" };
    }
  }

  const { data, error } = await supabase.auth.verifyOtp({ email: parsed.data.email, token: parsed.data.token, type: "email" });
  if (error || !data.user) {
    if (error?.status === 429) return { ok: false, error: "Too many attempts. Wait a minute and try again." };
    return { ok: false, error: "That code didn't work. Check it or resend." };
  }
  const { data: profile } = await supabase.from("profiles").select("onboarding_completed_at").eq("id", data.user.id).maybeSingle();
  return { ok: true, data: { onboarded: Boolean(profile?.onboarding_completed_at) } };
}

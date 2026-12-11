import "server-only";
import { after } from "next/server";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { isGoogleConfigured } from "@/lib/env";
import { syncAfterMutation } from "@/lib/google/sync";
import type { ActionResult } from "@/lib/types";

export type Session = { supabase: SupabaseClient; user: User };

/** Resolve the session for a server action. Never trust client-sent user ids. */
export async function requireUser(): Promise<Session | { error: string }> {
  const supabase = await createClient();
  if (!supabase) return { error: "Sign-in isn't configured on this server." };
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { error: "Sign in to continue." };
  return { supabase, user: data.user };
}

export function fail<T = null>(error: string): ActionResult<T> {
  return { ok: false, error };
}

export function ok<T>(data: T): ActionResult<T> {
  return { ok: true, data };
}

/** Live Google sync: mark dirty + sync after the response is sent (Part 11.6). */
export function scheduleCalendarSync(userId: string) {
  if (!isGoogleConfigured()) return;
  after(() => syncAfterMutation(userId));
}

import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCalendar, getReminders, getTrackerEntries, getUserClubs } from "./user";
import type { SyncInfo, ShellCounts } from "@/components/shell/AppShell";

/** Google connection status for the session user (service role, scoped to the user id). */
export async function getGoogleStatus(userId: string): Promise<SyncInfo & { email: string | null; lastError: string | null }> {
  const admin = createAdminClient();
  if (!admin) return { connected: false, status: null, lastSyncedAt: null, email: null, lastError: null };
  const { data } = await admin
    .from("google_connections")
    .select("status, last_synced_at, google_email, last_error")
    .eq("user_id", userId)
    .maybeSingle();
  if (!data) return { connected: false, status: null, lastSyncedAt: null, email: null, lastError: null };
  return { connected: true, status: data.status, lastSyncedAt: data.last_synced_at, email: data.google_email, lastError: data.last_error };
}

export async function getShellCounts(): Promise<ShellCounts> {
  const now = new Date();
  const [clubs, entries, reminders, upcoming] = await Promise.all([
    getUserClubs(),
    getTrackerEntries(),
    getReminders(),
    getCalendar(now, new Date(now.getTime() + 48 * 3600_000)).catch(() => []),
  ]);
  return {
    saved: clubs.filter((c) => c.saved).length,
    tracker: entries.filter((e) => e.status !== "result" && e.status !== "member").length,
    upcoming48h: upcoming.filter((i) => i.kind !== "reminder").length,
    overdueReminder: reminders.some((r) => !r.done && new Date(r.remindAt) < now),
  };
}

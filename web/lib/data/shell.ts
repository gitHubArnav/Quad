import "server-only";
import { getCalendar, getReminders, getTrackerEntries, getUserClubs } from "./user";
import type { ShellCounts } from "@/components/shell/AppShell";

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

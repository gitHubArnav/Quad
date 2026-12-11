import { DAY, formatShortDate, termOf } from "./dates";
import type { CycleSummary, Selectivity } from "./types";

export type RecruitmentStatusKind = "open_now" | "opens_soon" | "closed" | "join_anytime" | "not_listed";

export type RecruitmentStatus = {
  kind: RecruitmentStatusKind;
  label: string;
  /** The relevant cycle (soonest future deadline, else the most recent past one). */
  cycle: CycleSummary | null;
  /** The date that matters for sorting: deadline when open, opening date when soon. */
  sortDate: string | null;
};

export const STATUS_FILTER_LABELS: Record<RecruitmentStatusKind, string> = {
  open_now: "Open now",
  opens_soon: "Opens soon",
  join_anytime: "Join anytime",
  closed: "Closed",
  not_listed: "Not listed",
};

const OPENS_SOON_WINDOW = 45 * DAY;

function t(value: string | null | undefined): number | null {
  return value ? new Date(value).getTime() : null;
}

/** The relevant cycle: soonest future deadline_at, else the most recent past cycle (Part 10.2). */
export function pickRelevantCycle(cycles: CycleSummary[], now: Date): CycleSummary | null {
  if (cycles.length === 0) return null;
  const nowMs = now.getTime();
  const future = cycles
    .filter((c) => (t(c.deadlineAt) ?? -Infinity) > nowMs)
    .sort((a, b) => t(a.deadlineAt)! - t(b.deadlineAt)!);
  if (future.length) return future[0];
  // Cycles with an opening date in the future but no deadline yet are still upcoming.
  const upcoming = cycles
    .filter((c) => !c.deadlineAt && (t(c.opensAt) ?? -Infinity) > nowMs)
    .sort((a, b) => t(a.opensAt)! - t(b.opensAt)!);
  if (upcoming.length) return upcoming[0];
  const past = [...cycles].sort((a, b) => cycleEnd(b) - cycleEnd(a));
  return past[0];
}

function cycleEnd(c: CycleSummary): number {
  return t(c.deadlineAt) ?? t(c.decisionsAt) ?? t(c.opensAt) ?? new Date(Date.UTC(c.year, 0, 1)).getTime();
}

/** Derived recruitment status for a club "now" (Part 10.2). Pure. */
export function getRecruitmentStatus(
  club: { selectivity: Selectivity },
  cycles: CycleSummary[],
  now: Date = new Date(),
): RecruitmentStatus {
  const nowMs = now.getTime();

  const openCycle = cycles.find((c) => {
    const o = t(c.opensAt);
    const d = t(c.deadlineAt);
    return o !== null && d !== null && o <= nowMs && nowMs < d;
  });
  if (openCycle) {
    return {
      kind: "open_now",
      label: `Open now · closes ${formatShortDate(openCycle.deadlineAt!)}`,
      cycle: openCycle,
      sortDate: openCycle.deadlineAt,
    };
  }

  if (club.selectivity === "open") {
    return { kind: "join_anytime", label: "Join anytime", cycle: pickRelevantCycle(cycles, now), sortDate: null };
  }

  if (cycles.length === 0) {
    return { kind: "not_listed", label: "Recruitment not listed", cycle: null, sortDate: null };
  }

  const futureOpening = cycles
    .filter((c) => (t(c.opensAt) ?? -Infinity) > nowMs)
    .sort((a, b) => t(a.opensAt)! - t(b.opensAt)!)[0];

  if (futureOpening && t(futureOpening.opensAt)! - nowMs <= OPENS_SOON_WINDOW) {
    return {
      kind: "opens_soon",
      label: `Opens ${formatShortDate(futureOpening.opensAt!)}`,
      cycle: futureOpening,
      sortDate: futureOpening.opensAt,
    };
  }

  const relevant = pickRelevantCycle(cycles, now);
  if (futureOpening) {
    return {
      kind: "closed",
      label: `Opens ${formatShortDate(futureOpening.opensAt!)}`,
      cycle: futureOpening,
      sortDate: futureOpening.opensAt,
    };
  }
  // spec-extension: Part 10.2 does not cover a cycle with a future deadline but no opening
  // date. The admin entered a deadline without saying applications are closed, so it reads
  // as accepting applications until the deadline.
  if (relevant && relevant.deadlineAt && t(relevant.deadlineAt)! > nowMs && !relevant.opensAt) {
    return {
      kind: "open_now",
      label: `Open now · closes ${formatShortDate(relevant.deadlineAt)}`,
      cycle: relevant,
      sortDate: relevant.deadlineAt,
    };
  }
  return { kind: "closed", label: `Closed for ${termOf(now)}`, cycle: relevant, sortDate: null };
}

/** Next upcoming deadline across cycles (for "Deadline soonest" sort and countdowns). */
export function nextDeadline(cycles: CycleSummary[], now: Date = new Date()): string | null {
  const nowMs = now.getTime();
  const next = cycles
    .map((c) => c.deadlineAt)
    .filter((d): d is string => Boolean(d) && new Date(d!).getTime() > nowMs)
    .sort((a, b) => new Date(a).getTime() - new Date(b).getTime());
  return next[0] ?? null;
}

export const TERM_LABEL: Record<string, string> = { fall: "Fall", winter: "Winter", spring: "Spring", summer: "Summer" };

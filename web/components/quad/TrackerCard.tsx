"use client";
import { BellRing, MoreHorizontal } from "lucide-react";
import Link from "next/link";
import { forwardRef, type HTMLAttributes } from "react";
import { cn } from "@/lib/cn";
import { formatDate, formatTime } from "@/lib/dates";
import { nextDeadline } from "@/lib/recruitment";
import { CountdownChip, StatusPill } from "@/components/ui/Status";
import { Menu, type MenuItem } from "@/components/ui/Menu";
import { useNow } from "@/components/ui/useNow";
import type { ClubSummary, Reminder, TrackerEntry } from "@/lib/types";
import { ClubAvatar, clubBrandStyle } from "./ClubBits";

/** The next thing to do for an entry (coffee chat / interview time or deadline). */
export function nextAction(entry: TrackerEntry, club: ClubSummary, now: Date | null) {
  const n = now?.getTime() ?? 0;
  const items: { label: string; at: string }[] = [];
  if (entry.coffeeChatAt && new Date(entry.coffeeChatAt).getTime() > n) items.push({ label: "Coffee chat", at: entry.coffeeChatAt });
  if (entry.interviewAt && new Date(entry.interviewAt).getTime() > n) items.push({ label: "Interview", at: entry.interviewAt });
  items.sort((a, b) => a.at.localeCompare(b.at));
  const deadline = now ? nextDeadline(club.cycles, now) : null;
  return { step: items[0] ?? null, deadline, countdownAt: items[0]?.at && (!deadline || items[0].at < deadline) ? items[0].at : deadline };
}

type Props = {
  entry: TrackerEntry;
  club: ClubSummary;
  reminders?: Reminder[];
  href: string;
  menuItems?: MenuItem[];
  dragging?: boolean;
  onDeadlineHint?: (choice: "applied" | "withdrawn") => void;
} & HTMLAttributes<HTMLDivElement>;

export const TrackerCard = forwardRef<HTMLDivElement, Props>(function TrackerCard(
  { entry, club, reminders = [], href, menuItems, dragging, onDeadlineHint, className, ...rest },
  ref,
) {
  const now = useNow();
  const { step, countdownAt } = nextAction(entry, club, now);
  const hasReminder = reminders.some((r) => !r.done);
  const lastPassedDeadline = now
    ? club.cycles
        .map((c) => c.deadlineAt)
        .filter((d): d is string => Boolean(d) && new Date(d!) < now)
        .sort()
        .pop()
    : undefined;
  const deadlinePassedHint = entry.status === "interested" && entry.pipeline === "application" && lastPassedDeadline && !nextDeadline(club.cycles, now ?? new Date(0));
  return (
    <div
      ref={ref}
      data-club-id={club.id}
      className={cn(
        "club-brand-card group relative rounded-md border border-rule bg-surface p-3 transition-[box-shadow,transform] duration-[var(--dur-base)]",
        dragging && "scale-[1.02] shadow-pop",
        className,
      )}
      {...rest}
      style={{ ...clubBrandStyle(club), ...rest.style }}
    >
      <div className="flex items-center gap-2">
        <ClubAvatar name={club.name} category={club.category} logoUrl={club.logoUrl} size={24} />
        <Link href={href} scroll={false} className="min-w-0 flex-1 truncate text-[14px] font-bold leading-5 text-ink after:absolute after:inset-0">
          {club.name}
        </Link>
        {menuItems && (
          <span className="relative z-10">
            <Menu
              label={`${club.name} actions`}
              items={menuItems}
              trigger={(p) => (
                <button
                  {...p}
                  type="button"
                  aria-label={`More actions for ${club.name}`}
                  onPointerDown={(e) => e.stopPropagation()}
                  className="inline-flex size-7 items-center justify-center rounded-sm text-ink-3 hover:bg-hover-tint hover:text-ink"
                >
                  <MoreHorizontal size={16} strokeWidth={1.75} aria-hidden="true" />
                </button>
              )}
            />
          </span>
        )}
      </div>
      {!!entry.trackNames?.length && <p className="meta mt-1 text-ink-3">Tracks: {entry.trackNames.join(", ")}</p>}
      {(step || entry.pipeline === "application") && (
        <p className={cn("mt-1.5 truncate text-[14px] leading-5", step ? "text-ink-2" : "text-ink-4")}>
          {step ? `${step.label} · ${formatDate(step.at).split(",")[0]} ${formatTime(step.at)}` : "Dates set by the club"}
        </p>
      )}
      <div className="mt-2 flex items-center gap-2">
        {entry.pipeline === "open" && entry.status !== "result" && <StatusPill stage={entry.status} />}
        {entry.status === "result" && entry.resultOutcome ? <StatusPill stage={entry.resultOutcome} /> : null}
        {countdownAt && <CountdownChip date={countdownAt} />}
        {hasReminder && (
          <span className="text-ink-3" title="Has a reminder">
            <BellRing size={14} strokeWidth={1.75} aria-label="Has a reminder" />
          </span>
        )}
      </div>
      {deadlinePassedHint && onDeadlineHint && (
        <div className="relative z-10 mt-2 border-t border-rule pt-2">
          <p className="meta text-gold-700">Deadline passed. Did you apply?</p>
          <div className="mt-1.5 flex gap-1.5">
            <button type="button" onClick={() => onDeadlineHint("applied")} className="h-7 rounded-sm border border-rule-strong bg-surface px-2 text-[12px] font-medium text-ink hover:border-ink-3">
              Applied
            </button>
            <button type="button" onClick={() => onDeadlineHint("withdrawn")} className="h-7 rounded-sm px-2 text-[12px] font-medium text-ink-2 hover:bg-hover-tint">
              Didn&apos;t apply
            </button>
          </div>
        </div>
      )}
    </div>
  );
});

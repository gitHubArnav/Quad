"use client";
import { BellRing, Check, Plus } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { formatRange, formatShortDate, zonedParts } from "@/lib/dates";

export const EVENT_COLORS: Record<string, string> = {
  info_session: "#2963A2",
  general_meeting: "#4A6B5D",
  coffee_chat: "#5E5398",
  interview: "#7D5800",
  deadline: "#A63C29",
  recruitment_event: "#2A7480",
  personal: "#3E4657",
  reminder: "#3E4657",
};

export const EVENT_LABELS: Record<string, string> = {
  info_session: "Info session",
  general_meeting: "General meeting",
  coffee_chat: "Coffee chat",
  interview: "Interview",
  deadline: "Application deadline",
  recruitment_event: "Recruitment event",
  personal: "Personal",
  reminder: "Reminder",
};

const WEEKDAY = ["", "MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];
const MONTH = ["", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function DateBlock({ date, icon }: { date: string; icon?: ReactNode }) {
  const p = zonedParts(date);
  return (
    <div className="flex w-12 shrink-0 flex-col items-center leading-none">
      {icon ? (
        <span className="flex h-full items-center text-ink-3">{icon}</span>
      ) : (
        <>
          <span className="eyebrow text-ink-3">{WEEKDAY[p.weekday]}</span>
          <span className="display-s text-ink" style={{ lineHeight: "24px" }}>
            {p.day}
          </span>
          <span className="meta text-ink-3">{MONTH[p.month]}</span>
        </>
      )}
    </div>
  );
}

/** 56px agenda row: date block, title + club/location, time range + type dot, hover action. */
export function EventRow({
  title,
  type,
  startsAt,
  endsAt,
  allDay,
  clubName,
  clubSlug,
  location,
  right,
  onOpen,
  href,
  reminder,
  included,
  onToggleInclude,
  note,
}: {
  title: string;
  type: string;
  startsAt: string;
  endsAt?: string | null;
  allDay?: boolean;
  clubName?: string | null;
  clubSlug?: string | null;
  location?: string | null;
  right?: ReactNode;
  onOpen?: () => void;
  href?: string;
  reminder?: boolean;
  included?: boolean;
  onToggleInclude?: () => void;
  note?: string;
}) {
  const color = EVENT_COLORS[type] ?? EVENT_COLORS.personal;
  const sub = [clubName, location, note].filter(Boolean).join(" · ");
  const start = zonedParts(startsAt);
  const end = endsAt ? zonedParts(endsAt) : null;
  const midnightOnly = start.hour === 0 && start.minute === 0 && (!end || (end.hour === 0 && end.minute === 0));
  const dateOnly = allDay || midnightOnly;
  const time = dateOnly ? (type === "deadline" ? "Due" : "All day") : type === "deadline" ? `Due ${formatRange(startsAt)}` : formatRange(startsAt, endsAt);
  const titleEl = href ? (
    <Link href={href} className="truncate text-[15px] font-bold leading-[22px] text-ink after:absolute after:inset-0">
      {title}
    </Link>
  ) : onOpen ? (
    <button type="button" onClick={onOpen} className="truncate text-left text-[15px] font-bold leading-[22px] text-ink after:absolute after:inset-0">
      {title}
    </button>
  ) : (
    <span className="truncate text-[15px] font-bold leading-[22px] text-ink">{title}</span>
  );
  return (
    <div className="group relative flex min-h-14 items-center gap-3 px-4 py-2 hover:bg-surface-hover">
      <DateBlock date={startsAt} icon={reminder ? <BellRing size={16} strokeWidth={1.75} aria-hidden="true" /> : undefined} />
      <div className="flex min-w-0 flex-1 flex-col">
        {titleEl}
        {sub && <span className="truncate text-[14px] leading-5 text-ink-3">{sub}</span>}
      </div>
      <div className="relative z-10 flex shrink-0 items-center gap-3">
        {onToggleInclude && (
          <button
            type="button"
            onClick={onToggleInclude}
            className={cn(
              "inline-flex h-[30px] items-center gap-1.5 rounded-sm px-2.5 text-[13px] font-medium transition-opacity",
              included ? "text-success-700" : "border border-rule-strong bg-surface text-ink hover:border-ink-3",
              "md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100 [@media(hover:none)]:opacity-100",
              included && "md:opacity-100",
            )}
          >
            {included ? <Check size={14} strokeWidth={2} aria-hidden="true" /> : <Plus size={14} strokeWidth={1.75} aria-hidden="true" />}
            {included ? "On your calendar" : "Add to calendar"}
          </button>
        )}
        <span className="hidden flex-col items-end gap-0.5 sm:flex">
          <span className="meta text-ink-2">{time}</span>
          <span className="meta text-ink-3">{formatShortDate(startsAt)}</span>
        </span>
        <span aria-hidden="true" className="size-1.5 rounded-[999px]" style={{ backgroundColor: color }} />
        <span className="sr-only">{EVENT_LABELS[type]}</span>
        {right}
      </div>
      {clubSlug && !href && !onOpen && <Link href={`/clubs/${clubSlug}`} className="absolute inset-0" aria-label={`${title}, ${clubName ?? ""}`} />}
    </div>
  );
}

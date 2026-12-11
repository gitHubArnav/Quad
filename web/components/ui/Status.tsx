"use client";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { countdown } from "@/lib/dates";
import { useNow } from "@/components/ui/useNow";

export const STAGE_COLORS: Record<string, string> = {
  interested: "#646B7A",
  applied: "#2963A2",
  coffee_chat: "#5E5398",
  interview: "#7D5800",
  accepted: "#2C6E48",
  waitlisted: "#8A5A1F",
  rejected: "#A63C29",
  withdrawn: "#8C919D",
  attended: "#2963A2",
  member: "#2C6E48",
};

export const STAGE_LABELS: Record<string, string> = {
  interested: "Interested",
  applied: "Applied",
  coffee_chat: "Coffee chat",
  interview: "Interview",
  result: "Result",
  accepted: "Accepted",
  waitlisted: "Waitlisted",
  rejected: "Rejected",
  withdrawn: "Withdrawn",
  attended: "Attended",
  member: "Member",
};

/** 22px pill: dot + text in the stage colour on a 10% tint. Never colour alone. */
export function StatusPill({ stage, children, className }: { stage: string; children?: ReactNode; className?: string }) {
  const color = STAGE_COLORS[stage] ?? "#646B7A";
  return (
    <span
      className={cn("inline-flex h-[22px] shrink-0 items-center gap-1.5 rounded-xs px-2 text-[12px] font-medium leading-none transition-colors duration-[var(--dur-base)]", className)}
      style={{ color, backgroundColor: `${color}1A` }}
    >
      <span aria-hidden="true" className="size-1.5 rounded-[999px]" style={{ backgroundColor: color }} />
      {children ?? STAGE_LABELS[stage] ?? stage}
    </span>
  );
}

/** Generic badge with a tone. */
export function Badge({
  tone = "neutral",
  children,
  className,
  dashed,
}: {
  tone?: "neutral" | "gold" | "blue" | "success" | "danger";
  children: ReactNode;
  className?: string;
  dashed?: boolean;
}) {
  const tones = {
    neutral: "bg-surface-sunken text-ink-3",
    gold: "bg-gold-100 text-gold-700",
    blue: "bg-blue-50 text-blue-700",
    success: "bg-success-100 text-success-700",
    danger: "bg-danger-100 text-danger-700",
  };
  return (
    <span
      className={cn(
        "inline-flex h-[22px] max-w-full shrink-0 items-center gap-1.5 truncate rounded-xs px-2 text-[12px] font-medium leading-none",
        dashed ? "border border-dashed border-rule-strong bg-transparent text-ink-3" : tones[tone],
        className,
      )}
    >
      {tone === "gold" && !dashed && <span aria-hidden="true" className="size-1.5 shrink-0 rounded-[999px] bg-gold-500" />}
      {children}
    </span>
  );
}

/** "3d left", "Today", "Closed". Gold within 72h, rust when passed. */
export function CountdownChip({ date, className }: { date: string; className?: string }) {
  const now = useNow();
  if (!now) return <span className={cn("meta-strong inline-flex h-[22px] w-14 rounded-xs bg-surface-sunken", className)} aria-hidden="true" />;
  const c = countdown(date, now);
  return (
    <span
      className={cn(
        "meta-strong inline-flex h-[22px] shrink-0 items-center gap-1.5 rounded-xs px-2",
        c.tone === "soon" && "bg-gold-100 text-gold-700",
        c.tone === "passed" && "bg-danger-100 text-danger-700",
        c.tone === "normal" && "bg-surface-sunken text-ink-2",
        className,
      )}
    >
      {c.tone === "soon" && <span aria-hidden="true" className="size-1.5 rounded-[999px] bg-gold-500" />}
      {c.label}
    </span>
  );
}

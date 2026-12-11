"use client";
import { Plus } from "lucide-react";
import { cn } from "@/lib/cn";
import { formatShortDate } from "@/lib/dates";
import { useNow } from "@/components/ui/useNow";

export type TimelineStage = { key: string; label: string; date: string | null; eventIds?: string[] };

/**
 * Recruitment timeline: horizontal on desktop (nodes on a 1px rule), vertical on mobile.
 * Past nodes filled ink-3; the next node blue with a halo; a gold "Today" tick.
 */
export function Timeline({ stages, onAdd }: { stages: TimelineStage[]; onAdd?: (s: TimelineStage) => void }) {
  const now = useNow();
  const nowMs = now?.getTime() ?? 0;
  const dated = stages.filter((s) => s.date);
  const nextIdx = now ? stages.findIndex((s) => s.date && new Date(s.date).getTime() >= nowMs) : -1;
  // Where today falls: after the last past stage.
  const todayAfter = now ? stages.reduce((acc, s, i) => (s.date && new Date(s.date).getTime() < nowMs ? i : acc), -1) : -2;
  const showToday = now && dated.length > 0 && todayAfter < stages.length - 1 && todayAfter >= -1;

  return (
    <ol className="relative flex flex-col gap-5 md:flex-row md:gap-0" aria-label="Recruitment timeline">
      {stages.map((s, i) => {
        const past = Boolean(now && s.date && new Date(s.date).getTime() < nowMs);
        const next = i === nextIdx;
        return (
          <li key={s.key} className="relative flex gap-3 md:flex-1 md:flex-col md:gap-0 md:pr-3">
            {/* connector */}
            <span aria-hidden="true" className={cn("absolute bg-rule", "left-[4.5px] top-3 h-[calc(100%+20px)] w-px md:left-0 md:top-[4.5px] md:h-px md:w-full", i === stages.length - 1 && "hidden md:block md:w-0")} />
            {showToday && todayAfter === i - 1 && (
              <span aria-hidden="true" className="absolute -top-2 left-[-6px] hidden h-5 w-0.5 bg-gold-500 md:block" />
            )}
            <span
              aria-hidden="true"
              className={cn(
                "relative z-[1] mt-1 size-2.5 shrink-0 rounded-[999px] border md:mt-0",
                past && "border-ink-3 bg-ink-3",
                next && "border-blue-600 bg-blue-600 shadow-[0_0_0_4px_var(--blue-100)]",
                !past && !next && "border-rule-strong bg-surface",
              )}
            />
            <div className="min-w-0 md:mt-3">
              <p className="label text-ink">{s.label}</p>
              <p className={cn("meta mt-0.5", s.date ? "text-ink-2" : "text-ink-4")}>{s.date ? formatShortDate(s.date) : "Date TBA"}</p>
              {showToday && todayAfter === i - 1 && <p className="meta mt-0.5 text-gold-700 md:hidden">Today</p>}
              {onAdd && s.eventIds && s.eventIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => onAdd(s)}
                  aria-label={`Add ${s.label} to calendar`}
                  className="mt-1 inline-flex h-7 items-center gap-1 rounded-sm px-1.5 text-[12px] font-medium text-blue-700 hover:bg-hover-tint"
                >
                  <Plus size={14} strokeWidth={1.75} aria-hidden="true" /> Add
                </button>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

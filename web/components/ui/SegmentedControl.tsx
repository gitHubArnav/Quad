"use client";
import { useRef, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export type Segment<T extends string> = { value: T; label: ReactNode; icon?: ReactNode; ariaLabel?: string };

/** View switch with radiogroup semantics; arrow keys move selection. */
export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  label,
  className,
  size = "md",
}: {
  value: T;
  onChange: (v: T) => void;
  options: Segment<T>[];
  label: string;
  className?: string;
  size?: "md" | "lg";
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const idx = options.findIndex((o) => o.value === value);
  const move = (delta: number) => {
    const next = (idx + delta + options.length) % options.length;
    onChange(options[next].value);
    refs.current[next]?.focus();
  };
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn("inline-flex shrink-0 rounded-sm border border-rule bg-surface-sunken p-0.5", size === "md" ? "h-8" : "h-10", className)}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight" || e.key === "ArrowDown") {
          e.preventDefault();
          move(1);
        } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
          e.preventDefault();
          move(-1);
        }
      }}
    >
      {options.map((o, i) => {
        const selected = o.value === value;
        return (
          <button
            key={o.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={o.ariaLabel}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(o.value)}
            className={cn(
              "inline-flex flex-1 items-center justify-center gap-1.5 rounded-xs px-3 text-[13px] font-medium whitespace-nowrap transition-colors duration-[var(--dur-base)]",
              selected ? "border border-rule-strong bg-surface text-ink" : "border border-transparent text-ink-3 hover:text-ink-2",
            )}
          >
            {o.icon}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** Text tabs with a sliding 2px blue underline (club page sections on mobile). */
export function Tabs<T extends string>({
  value,
  onChange,
  tabs,
  label,
}: {
  value: T;
  onChange: (v: T) => void;
  tabs: { value: T; label: string }[];
  label: string;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const idx = tabs.findIndex((t) => t.value === value);
  return (
    <div role="tablist" aria-label={label} className="relative flex gap-6 border-b border-rule">
      {tabs.map((t, i) => (
        <button
          key={t.value}
          ref={(el) => {
            refs.current[i] = el;
          }}
          role="tab"
          type="button"
          id={`tab-${t.value}`}
          aria-selected={t.value === value}
          aria-controls={`panel-${t.value}`}
          tabIndex={t.value === value ? 0 : -1}
          onClick={() => onChange(t.value)}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
              e.preventDefault();
              const n = (idx + (e.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
              onChange(tabs[n].value);
              refs.current[n]?.focus();
            }
          }}
          className={cn(
            "relative h-10 text-[14px] font-medium transition-colors",
            t.value === value ? "text-ink" : "text-ink-3 hover:text-ink-2",
          )}
        >
          {t.label}
          <span
            aria-hidden="true"
            className={cn(
              "absolute inset-x-0 -bottom-px h-0.5 bg-blue-600 transition-opacity duration-[var(--dur-base)]",
              t.value === value ? "opacity-100" : "opacity-0",
            )}
          />
        </button>
      ))}
    </div>
  );
}

"use client";
import { Check, X } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";

type ChipProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onChange"> & {
  selected?: boolean;
  count?: number;
  children: ReactNode;
};

/** 32px toggle chip with aria-pressed. Selected: blue fill + check. */
export function Chip({ selected = false, count, className, children, ...rest }: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-xs border px-3 text-[13px] font-medium transition-colors duration-[var(--dur-base)] touch-target",
        selected ? "border-blue-600 bg-blue-600 text-white" : "border-rule-strong bg-surface text-ink-2 hover:border-ink-3",
        "disabled:opacity-45",
        className,
      )}
      {...rest}
    >
      {selected && <Check size={14} strokeWidth={2} aria-hidden="true" />}
      {children}
      {count !== undefined && <span className={cn("meta", selected ? "text-white/80" : "text-ink-3")}>{count}</span>}
    </button>
  );
}

/** Removable token chip (active filters). */
export function RemovableChip({ children, onRemove, label }: { children: ReactNode; onRemove: () => void; label: string }) {
  return (
    <span className="inline-flex h-8 items-center gap-1 rounded-xs border border-rule-strong bg-surface pl-3 pr-1 text-[13px] font-medium text-ink-2">
      {children}
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove ${label}`}
        className="inline-flex size-6 items-center justify-center rounded-xs text-ink-3 hover:bg-hover-tint hover:text-ink"
      >
        <X size={14} strokeWidth={1.75} aria-hidden="true" />
      </button>
    </span>
  );
}

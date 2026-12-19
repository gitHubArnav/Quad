"use client";
import { Check, X } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { useState } from "react";
import { cn } from "@/lib/cn";

type ChipProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onChange"> & {
  selected?: boolean;
  count?: number;
  children: ReactNode;
};

/** 32px toggle chip with aria-pressed. Selected: blue fill + check. */
export function Chip({ selected = false, count, className, children, onClick, onAnimationEnd, ...rest }: ChipProps) {
  const [pulse, setPulse] = useState(false);
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={(event) => {
        setPulse(true);
        onClick?.(event);
      }}
      onAnimationEnd={(event) => { setPulse(false); onAnimationEnd?.(event); }}
      className={cn(
        "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[13px] font-medium transition-[color,background-color,border-color,transform] duration-[var(--dur-base)] touch-target",
        selected ? "border-rule-strong bg-paper text-ink" : "border-rule-strong bg-surface text-ink-2 hover:border-ink-3",
        "disabled:opacity-45",
        pulse && "chip-squash",
        className,
      )}
      {...rest}
    >
      {selected && <Check size={14} strokeWidth={2} aria-hidden="true" />}
      {children}
      {count !== undefined && <span className="meta text-ink-3">{count}</span>}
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

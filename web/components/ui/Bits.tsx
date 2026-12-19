import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/cn";

export function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <kbd
      className={cn(
        "inline-flex items-center rounded-xs border border-rule-strong bg-surface px-[5px] py-px font-mono text-[11px] font-medium leading-[14px] text-ink-3",
        className,
      )}
    >
      {children}
    </kbd>
  );
}

export function ProgressBar({ value, label, className }: { value: number; label: string; className?: string }) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      className={cn("h-1 w-full overflow-hidden rounded-[999px] bg-surface-sunken", className)}
    >
      <div className="h-full rounded-[999px] bg-blue-500 transition-[width] duration-[var(--dur-slow)]" style={{ width: `${pct}%` }} />
    </div>
  );
}

export function initialsOf(name: string | null | undefined, email?: string): string {
  const source = (name || email?.split("@")[0] || "?").trim();
  const parts = source.split(/[\s._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "?") + (parts[1]?.[0] ?? "")).toUpperCase();
}

/** User avatar: circle, initials on blue-100. */
export function Avatar({ name, email, src, size = 24 }: { name: string | null | undefined; email?: string; src?: string | null; size?: 24 | 32 | 40 }) {
  return (
    <span
      aria-hidden="true"
      className="relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[999px] bg-blue-100 font-bold text-blue-900"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.4) }}
    >
      {src ? <img src={src} alt="" className="absolute inset-0 h-full w-full object-cover" /> : initialsOf(name, email)}
    </span>
  );
}

export function Skeleton({ className, style }: { className?: string; style?: CSSProperties }) {
  return <span aria-hidden="true" className={cn("skeleton block", className)} style={style} />;
}

import Image from "next/image";
import { env } from "@/lib/env";
import { cn } from "@/lib/cn";

/**
 * The Quad mark (spec Part 5.9): a square plot with one filled quadrant and a diagonal
 * walkway that doubles as the tail of a Q. currentColor-driven; `twoTone` fills the
 * square in blue-600 (favicon and landing lockup).
 */
export function QuadMark({ size = 24, twoTone = false, className, title = "Quad" }: { size?: number; twoTone?: boolean; className?: string; title?: string | null }) {
  return (
    <svg
      viewBox="0 0 32 32"
      width={size}
      height={size}
      fill="none"
      role={title ? "img" : undefined}
      aria-label={title ?? undefined}
      aria-hidden={title ? undefined : true}
      className={cn("shrink-0", className)}
    >
      <rect x="3.25" y="3.25" width="21.5" height="21.5" rx="5.5" stroke="currentColor" strokeWidth="2.5" />
      <rect x="7.5" y="7.5" width="7" height="7" rx="1.75" fill={twoTone ? "var(--blue-600)" : "currentColor"} />
      <path d="M17.5 17.5 L28.5 28.5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

/** Mark + lowercase wordmark. Sizes: mark 24/wordmark 20, mark 32/wordmark 26 (gap 8px at 24). */
export function QuadLockup({ mark = 24, twoTone = false, className }: { mark?: number; twoTone?: boolean; className?: string }) {
  const word = mark >= 32 ? 26 : mark <= 22 ? Math.round(mark * 0.86) : Math.round(mark * (20 / 24));
  return (
    <span className={cn("inline-flex items-end text-ink", className)} style={{ gap: Math.round(mark / 3) }}>
      <QuadMark size={mark} twoTone={twoTone} title={null} />
      <span
        className="font-bold lowercase"
        style={{ fontSize: word, lineHeight: 1, letterSpacing: "-0.045em", paddingBottom: Math.round(mark * (7.25 / 32)) - 1 }}
      >
        quad
      </span>
      <span className="sr-only">Quad</span>
    </span>
  );
}

/**
 * UCLA mark: renders the official file only when the owner has confirmed permission
 * (NEXT_PUBLIC_UCLA_MARK_ENABLED=true) and placed it in public/brand/ucla/. Never drawn,
 * traced or recoloured in code. Otherwise the plain text "UCLA".
 */
export function UclaMark({ height = 16, className }: { height?: number; className?: string }) {
  if (env.uclaMarkEnabled) {
    // Intrinsic aspect ratio of the official file is unknown here; width auto via CSS keeps it unmodified.
    return (
      <Image
        src="/brand/ucla/ucla-wordmark.svg"
        alt="UCLA"
        height={height}
        width={height * 4}
        className={cn("inline-block w-auto", className)}
        style={{ height, width: "auto" }}
        unoptimized
      />
    );
  }
  return <span className={cn("font-bold text-ink-2", className)}>UCLA</span>;
}

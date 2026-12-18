import Image from "next/image";
import { env } from "@/lib/env";
import { cn } from "@/lib/cn";

/** Official supplied Quad mark; explicit appearance choices override the OS theme. */
export function QuadMark({ size = 24, twoTone = false, className, title = "Quad" }: { size?: number; twoTone?: boolean; className?: string; title?: string | null }) {
  const lightSrc = twoTone ? "/brand/quad-logo-transparent.png" : "/brand/quad-logo-light.png";
  const imageProps = {
    width: size,
    height: size,
    alt: title ?? "",
    "aria-hidden": title ? undefined : true,
    className: "block shrink-0",
    style: { width: size, height: size, objectFit: "contain" as const },
    loading: "eager" as const,
    fetchPriority: "high" as const,
    unoptimized: true,
  };
  return (
    <picture className={cn("inline-flex shrink-0", className)}>
      <Image src={lightSrc} {...imageProps} className="quad-mark-light block shrink-0" />
      <Image src="/brand/quad-logo-dark.png" {...imageProps} className="quad-mark-dark hidden shrink-0" />
    </picture>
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

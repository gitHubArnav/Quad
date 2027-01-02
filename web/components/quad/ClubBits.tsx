"use client";
import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import { cn } from "@/lib/cn";
import { useNow } from "@/components/ui/useNow";
import { Badge } from "@/components/ui/Status";
import { getRecruitmentStatus, type RecruitmentStatusKind } from "@/lib/recruitment";
import { formatShortDate } from "@/lib/dates";
import { usesQuadApplicantPortal } from "@/lib/application-clubs";
import type { CycleSummary } from "@/lib/types";

const CATEGORY_COLORS: Record<string, [string, string]> = {
  Finance: ["#E4EDF7", "#1E4E82"],
  Consulting: ["#ECE8F4", "#4B4280"],
  Business: ["#EFEBE2", "#5A4E36"],
  Entrepreneurship: ["#FAEFD0", "#7D5800"],
  Technology: ["#E2EFF0", "#235F68"],
  Engineering: ["#E6ECE8", "#3D5C4E"],
  "Science & Math": ["#EDE9E6", "#5B4B43"],
};

const ONBOARDING_BRAND_COLORS: Record<string, string[]> = {
  "180 Degrees Consulting": ["#7AAE36", "#FFFFFF", "#231F20"],
  "Ascend at UCLA": ["#FF5E00", "#00BF63", "#FFFFFF"],
  "Bruin Microfinance": ["#2AA967", "#FFFFFF"],
};

/** Brand color from the onboarding form, with a fallback to the submitted logo palette. */
export function clubBrandStyle(club: { name: string; brandColors?: string[] }): CSSProperties {
  const colors = club.brandColors?.length ? club.brandColors : ONBOARDING_BRAND_COLORS[club.name] ?? [];
  const primary = colors.find((color) => /^#[0-9a-f]{6}$/i.test(color)) ?? "#6B7280";
  return { "--club-brand-color": primary } as CSSProperties;
}

const STOP = new Set(["at", "ucla", "of", "the", "and", "@", "for", "in", "group", "&"]);

/** Up to two initials from significant words (Part 5.8). */
export function clubInitials(name: string): string {
  const words = name
    .replace(/[()]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  const significant = words.filter((w) => !STOP.has(w.toLowerCase()));
  const use = significant.length ? significant : words;
  const tok = (w: string) => (/^\d/.test(w) ? w.replace(/\D.*$/, "").slice(0, 2) : w[0]);
  if (use.length === 1) {
    const w = use[0];
    return (/^\d/.test(w) ? w.slice(0, 2) : w.slice(0, 2)).toUpperCase();
  }
  const first = tok(use[0]);
  if (first.length >= 2) return first.slice(0, 2).toUpperCase();
  return (first + tok(use[1])[0]).toUpperCase();
}

/** Deterministic category-coloured tile with initials, or the admin-uploaded logo. */
export function ClubAvatar({ name, category, logoUrl, size = 40, className }: { name: string; category: string; logoUrl?: string | null; size?: 24 | 32 | 40 | 48 | 64 | 96; className?: string }) {
  const resolvedLogoUrl = logoUrl ?? (
    name.trim() === "180 Degrees Consulting" ? "/clubs/180-degrees-consulting.png"
      : name.trim() === "Bruin Microfinance" ? "/clubs/bruin-microfinance.png"
        : name.trim() === "Ascend at UCLA" ? "/clubs/ascend-at-ucla.png"
        : null
  );
  if (resolvedLogoUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={resolvedLogoUrl}
        alt=""
        width={size}
        height={size}
        className={cn("shrink-0 rounded-md border border-rule bg-surface object-contain", className)}
        style={{ width: size, height: size }}
      />
    );
  }
  const [bg, fg] = CATEGORY_COLORS[category] ?? ["#ECE9E1", "#3E4657"];
  return (
    <span
      aria-hidden="true"
      className={cn("inline-flex shrink-0 items-center justify-center rounded-md font-bold", className)}
      style={{ width: size, height: size, backgroundColor: bg, color: fg, fontSize: Math.round(size * 0.4), letterSpacing: "-0.02em" }}
    >
      {clubInitials(name)}
    </span>
  );
}

/** Four squares echoing the Quad grid. No percentages (Part 7.2). */
export function MatchMeter({ tier, animate = false, className }: { tier: number; animate?: boolean; className?: string }) {
  return (
    <span className={cn("inline-flex items-center", className)} aria-label={`Match strength: ${tier} of 4`} role="img">
      <span className="inline-flex gap-[3px]" aria-hidden="true">
        {[1, 2, 3, 4].map((i) => (
          <span
            key={i}
            className={cn("size-2 rounded-[2px]", i <= tier ? "bg-blue-600" : "border border-rule-strong bg-surface")}
            style={animate && i <= tier ? { animation: `quad-fill var(--dur-base) var(--ease) both`, animationDelay: `${(i - 1) * 60}ms` } : undefined}
          />
        ))}
      </span>
    </span>
  );
}

/** One line of real reasons; keywords emphasised. */
export function WhyLine({ reasons, className }: { reasons: string[]; className?: string }) {
  if (!reasons.length) return null;
  return (
    <p className={cn("truncate text-[14px] leading-5 text-ink-2", className)}>
      {reasons.slice(0, 2).map((r, i) => (
        <span key={r}>
          {i > 0 && <span aria-hidden="true" className="px-2 text-ink-3">·</span>}
          {emphasise(r)}
        </span>
      ))}
    </p>
  );
}

function emphasise(reason: string): ReactNode {
  const m = /^(Matches|For|Fits|Popular with|Fits your) (.+?)( majors| hrs\/week)?$/.exec(reason);
  if (!m) return reason;
  return (
    <span className="inline-flex whitespace-nowrap">
      <span>{m[1]}</span><span className="ml-1.5 font-medium text-ink">{m[2]}</span>
      {m[3] ?? ""}
    </span>
  );
}

const STATUS_TONE: Record<RecruitmentStatusKind, "gold" | "blue" | "neutral" | "success"> = {
  open_now: "gold",
  opens_soon: "blue",
  closed: "neutral",
  not_listed: "neutral",
};

/** Derived recruitment status badge (Part 7.2). Computed on the client so "now" is fresh. */
export function RecruitmentStatusBadge({ cycles, className, clubName, cardLabel = false, applicationsOpenOverride = null }: { cycles: CycleSummary[]; className?: string; clubName?: string; cardLabel?: boolean; applicationsOpenOverride?: boolean | null }) {
  const now = useNow();
  if (!now) return <span className={cn("inline-block h-[22px] w-24 rounded-xs bg-surface-sunken", className)} aria-hidden="true" />;
  const status = getRecruitmentStatus(cycles, now, applicationsOpenOverride);
  if (cardLabel && clubName) {
    const onQuad = usesQuadApplicantPortal(clubName);
    const nextOpen = status.cycle?.opensAt && new Date(status.cycle.opensAt) > now ? status.cycle.opensAt : null;
    const open = status.kind === "open_now";
    const date = open && status.cycle?.deadlineAt
      ? ` · closes ${formatShortDate(status.cycle.deadlineAt)}`
      : nextOpen
        ? ` · ${formatShortDate(nextOpen)}`
        : "";
    const label = onQuad
      ? open
        ? `On Quad · Apps open${date}`
        : cycles.length
          ? "On Quad · Recruitment listed · Apps soon"
          : "On Quad · Apps soon"
      : open
        ? `Off Quad · Recruitment listed · Apps open${date}`
        : "Off Quad · Apply off Quad soon";
    return <Badge tone={open ? "gold" : "neutral"} className={className}>{label}</Badge>;
  }
  return (
    <Badge tone={status.kind === "not_listed" ? "gold" : STATUS_TONE[status.kind]} className={className}>
      {status.label}
    </Badge>
  );
}

export function SectionHeader({ title, count, action, id, as: As = "h2" }: { title: string; count?: number; action?: ReactNode; id?: string; as?: "h2" | "h3" }) {
  return (
    <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <As id={id} className="h2 min-w-0 text-ink">
        {title}
        {count !== undefined && <span className="meta ml-2 font-normal text-ink-3">{count}</span>}
      </As>
      {action}
    </div>
  );
}

export function SectionLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="text-[13px] font-medium text-blue-700 underline-offset-[3px] hover:underline">
      {children}
    </Link>
  );
}


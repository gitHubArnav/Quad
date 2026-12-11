"use client";
import Link from "next/link";
import { MoreHorizontal } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { CountdownChip } from "@/components/ui/Status";
import { Menu, type MenuItem } from "@/components/ui/Menu";
import { nextDeadline } from "@/lib/recruitment";
import { useNow } from "@/components/ui/useNow";
import type { ClubSummary } from "@/lib/types";
import { ClubAvatar, MatchMeter, RecruitmentStatusBadge, WhyLine, commitmentLabel } from "./ClubBits";
import { SaveButton, TrackButton } from "./ClubActions";

export function clubHref(slug: string, from?: string) {
  return from ? `/clubs/${slug}?from=${encodeURIComponent(from)}` : `/clubs/${slug}`;
}

function NextDate({ club }: { club: ClubSummary }) {
  const now = useNow();
  if (!now) return <span className="meta text-ink-4">—</span>;
  const d = nextDeadline(club.cycles, now) ?? (club.nextEventAt && new Date(club.nextEventAt) > now ? club.nextEventAt : null);
  return d ? <CountdownChip date={d} /> : <span className="meta text-ink-4">—</span>;
}

export const CLUB_ROW_GRID = "md:grid md:grid-cols-[32px_minmax(0,1fr)_200px_96px_96px_136px] md:items-center md:gap-4";

/** 64px row (list view: Explore, Saved, search). Mobile: two-line stacked layout. */
export function ClubRow({
  club,
  from,
  compact = false,
  extra,
  menuItems,
  leading,
}: {
  club: ClubSummary;
  from?: string;
  compact?: boolean;
  extra?: ReactNode;
  menuItems?: MenuItem[];
  leading?: ReactNode;
}) {
  const commitment = commitmentLabel(club.commitmentMin, club.commitmentMax);
  if (compact) {
    return (
      <div className="group relative flex h-[52px] items-center gap-3 px-4 hover:bg-surface-hover">
        <ClubAvatar name={club.name} category={club.category} logoUrl={club.logoUrl} size={24} />
        <Link href={clubHref(club.slug, from)} className="min-w-0 flex-1 truncate text-[14px] font-bold text-ink after:absolute after:inset-0">
          {club.name}
        </Link>
        <span className="meta hidden shrink-0 text-ink-3 sm:inline">{club.category}</span>
        {extra && <span className="relative z-10">{extra}</span>}
      </div>
    );
  }
  const rowGrid = leading
    ? "md:grid md:grid-cols-[16px_32px_minmax(0,1fr)_200px_96px_96px_136px] md:items-center md:gap-4"
    : CLUB_ROW_GRID;
  return (
    <div data-club-id={club.id} className={cn("group relative min-w-0 px-4 py-3 hover:bg-surface-hover md:h-16 md:py-0", rowGrid)}>
      <div className="flex items-start gap-3 md:contents">
        {leading}
        <ClubAvatar name={club.name} category={club.category} logoUrl={club.logoUrl} size={32} />
        <div className="min-w-0 flex-1">
          <Link
            href={clubHref(club.slug, from)}
            className="block truncate text-[15px] font-bold leading-[22px] text-ink after:absolute after:inset-0 focus-visible:outline-offset-[-2px]"
          >
            {club.name}
          </Link>
          <p className="meta truncate text-ink-3">{club.category}</p>
        </div>
        <div className="relative z-10 flex items-center gap-1 md:hidden">
          <SaveButton club={club} size="sm" />
          {menuItems && <RowMenu items={menuItems} name={club.name} />}
        </div>
      </div>
      <div className="mt-2 flex items-center gap-2 pl-11 md:contents">
        <span className="min-w-0">
          <RecruitmentStatusBadge selectivity={club.selectivity} cycles={club.cycles} />
        </span>
        <span className={cn("meta hidden md:inline", commitment ? "text-ink-2" : "text-ink-4")}>{commitment ?? "—"}</span>
        <span className="ml-auto md:ml-0">
          <NextDate club={club} />
        </span>
      </div>
      <div className="relative z-10 hidden items-center justify-end gap-1 md:flex">
        {extra}
        <SaveButton club={club} size="sm" />
        <TrackButton club={club} />
        {menuItems && <RowMenu items={menuItems} name={club.name} />}
      </div>
    </div>
  );
}

function RowMenu({ items, name }: { items: MenuItem[]; name: string }) {
  return (
    <Menu
      label={`${name} actions`}
      items={items}
      trigger={(p) => (
        <button {...p} type="button" aria-label={`More actions for ${name}`} className="inline-flex size-7 items-center justify-center rounded-sm text-ink-3 hover:bg-hover-tint hover:text-ink">
          <MoreHorizontal size={16} strokeWidth={1.75} aria-hidden="true" />
        </button>
      )}
    />
  );
}

/** Grid card (Explore grid, welcome screen, For You "Recommended"). Fixed 196px. */
export function ClubCard({ club, reasons, tier, from, animateMeter }: { club: ClubSummary; reasons?: string[]; tier?: number; from?: string; animateMeter?: boolean }) {
  const commitment = commitmentLabel(club.commitmentMin, club.commitmentMax);
  return (
    <div className="group relative flex h-[196px] flex-col rounded-md border border-rule bg-surface p-4 transition-[border-color,transform] duration-[var(--dur-fast)] hover:-translate-y-px hover:border-ink-3">
      <div className="flex items-start gap-3">
        <ClubAvatar name={club.name} category={club.category} logoUrl={club.logoUrl} size={40} />
        <Link href={clubHref(club.slug, from)} className="line-clamp-2 min-w-0 flex-1 text-[15px] font-bold leading-[22px] text-ink after:absolute after:inset-0 after:rounded-md">
          {club.name}
        </Link>
        <span className="relative z-10 -mr-1.5 -mt-1">
          <SaveButton club={club} />
        </span>
      </div>
      <p className="eyebrow mt-3 text-ink-3">
        {club.category}
        {club.memberType === "graduate" && " · GRADUATE"}
      </p>
      <div className="mt-1 min-h-5">
        {reasons ? (
          <WhyLine reasons={reasons} />
        ) : club.shortDescription ? (
          <p className="truncate text-[14px] leading-5 text-ink-2">{club.shortDescription}</p>
        ) : null}
      </div>
      <div className="mt-auto flex items-center justify-between gap-2">
        <RecruitmentStatusBadge selectivity={club.selectivity} cycles={club.cycles} />
        {tier ? <MatchMeter tier={tier} animate={animateMeter} /> : commitment ? <span className="meta text-ink-3">{commitment.replace(" hrs/wk", " hrs/wk")}</span> : null}
      </div>
    </div>
  );
}

/** For You feed row (96px). */
export function FeedItem({ club, reasons, tier, animateMeter, onDismiss }: { club: ClubSummary; reasons: string[]; tier: number; animateMeter?: boolean; onDismiss: () => void }) {
  return (
    <div data-club-id={club.id} className="group relative flex gap-3 px-4 py-4 hover:bg-surface-hover md:h-24 md:items-center md:py-0">
      <ClubAvatar name={club.name} category={club.category} logoUrl={club.logoUrl} size={48} />
      <div className="min-w-0 flex-1">
        <p className="eyebrow text-ink-3">{club.category}</p>
        <Link href={clubHref(club.slug, "For You")} className="block truncate text-[16px] font-bold leading-[22px] text-ink after:absolute after:inset-0">
          {club.name}
        </Link>
        <WhyLine reasons={reasons} />
        <div className="mt-2 flex flex-wrap items-center gap-3 md:hidden">
          <RecruitmentStatusBadge selectivity={club.selectivity} cycles={club.cycles} />
          <MatchMeter tier={tier} animate={animateMeter} />
        </div>
      </div>
      <div className="hidden shrink-0 flex-col items-end gap-2 md:flex">
        <RecruitmentStatusBadge selectivity={club.selectivity} cycles={club.cycles} />
        <MatchMeter tier={tier} animate={animateMeter} />
      </div>
      <div className="relative z-10 flex shrink-0 items-start gap-1 md:items-center">
        <SaveButton club={club} size="sm" />
        <span className="hidden md:inline-flex">
          <TrackButton club={club} />
        </span>
        <RowMenu name={club.name} items={[{ label: "Not interested", onSelect: onDismiss }]} />
      </div>
    </div>
  );
}

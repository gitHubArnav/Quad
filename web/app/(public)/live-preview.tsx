"use client";
import Link from "next/link";
import { ChevronDown, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { ClubAvatar } from "@/components/quad/ClubBits";
import { controlClass } from "@/components/ui/Field";
import { matchRank } from "@/components/shell/ClubIndex";
import { cn } from "@/lib/cn";
import { formatShortDate } from "@/lib/dates";
import { nextDeadline } from "@/lib/recruitment";
import type { ClubSummary } from "@/lib/types";

/** The "free sample": a real, interactive mini-directory over the cached index. */
export function LivePreview({ clubs }: { clubs: ClubSummary[] | null }) {
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("All");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const categories = useMemo(() => ["All", ...new Set((clubs ?? []).map((c) => c.category).filter(Boolean).sort((a, b) => a.localeCompare(b)))], [clubs]);
  const matching = useMemo(() => {
    if (!clubs) return [];
    const now = new Date();
    return clubs
      .filter((c) => category === "All" || c.category === category)
      .map((c) => ({ c, rank: matchRank(q, [c.name, c.category, ...c.tags, ...c.majors]), deadline: nextDeadline(c.cycles, now) }))
      .filter((x) => x.rank >= 0)
      .sort((a, b) => {
        if (a.deadline && b.deadline) return a.deadline.localeCompare(b.deadline) || b.rank - a.rank || a.c.name.localeCompare(b.c.name);
        if (a.deadline) return -1;
        if (b.deadline) return 1;
        return b.rank - a.rank || a.c.name.localeCompare(b.c.name);
      });
  }, [clubs, q, category]);
  // Keep the signed-out preview compact enough to show every club row at once.
  const results = matching.slice(0, 3);

  return (
    <div>
      <div className="rounded-lg border border-rule bg-surface p-4 pb-0">
        <div className="mb-3 flex items-baseline justify-between">
          <p className="eyebrow text-ink-3">Recruiting now</p>
          {clubs && <p className="meta text-ink-3">{clubs.length} clubs</p>}
        </div>
        <label htmlFor="preview-search" className="sr-only">
          Search clubs
        </label>
        <div className="relative">
          <Search size={16} strokeWidth={1.75} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" aria-hidden="true" />
          <input
            id="preview-search"
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Try: consulting, quant, robotics"
            className={cn(controlClass(), "h-10 pl-9")}
            disabled={!clubs}
          />
        </div>
        {clubs && (
          <div role="group" aria-label="Filter clubs by category" className="scroll-fade-x mt-3 flex gap-1.5 overflow-x-auto pb-1">
            {categories.map((item) => (
              <button key={item} type="button" aria-pressed={category === item} onClick={() => setCategory(item)} className={cn("shrink-0 rounded-full border px-2.5 py-1 text-[12px] font-medium transition-colors", category === item ? "border-ink bg-ink text-paper" : "border-rule-strong text-ink-2 hover:bg-surface-hover")}>
                {item}
              </button>
            ))}
          </div>
        )}
        {clubs ? (
          <div className="-mx-4 mt-3 border-t border-rule" aria-live="polite">
            {results.length === 0 && <p className="px-4 py-4 text-[14px] text-ink-3">No clubs match “{q}”</p>}
            {results.map(({ c, deadline }) => {
              const isExpanded = expanded === c.id || (expanded === null && hovered === c.id);
              return (
                <section
                  key={c.id}
                  onMouseEnter={() => setHovered(c.id)}
                  onMouseLeave={() => setHovered((current) => current === c.id ? null : current)}
                  onFocusCapture={() => setHovered(c.id)}
                  onBlurCapture={(event) => {
                    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                      setHovered((current) => current === c.id ? null : current);
                    }
                  }}
                  className="border-b border-rule last:border-b-0"
                >
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    aria-controls={`club-preview-${c.id}`}
                    onClick={() => setExpanded(expanded === c.id ? null : c.id)}
                    className="flex min-h-[56px] w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-surface-hover"
                  >
                    <ClubAvatar name={c.name} category={c.category} logoUrl={c.logoUrl} size={24} />
                    <span className="min-w-0 flex-1 truncate text-[14px] font-semibold text-ink">{c.name}</span>
                    {deadline && <span className="landing-deadline hidden shrink-0 sm:inline-flex">Apps due {formatShortDate(deadline)}</span>}
                    <span className="hidden shrink-0 rounded-full bg-surface-hover px-2 py-1 text-[11px] font-medium text-ink-3 sm:inline-flex">{c.category}</span>
                    <ChevronDown size={16} aria-hidden="true" className={cn("shrink-0 text-ink-3 transition-transform duration-200", isExpanded && "rotate-180")} />
                  </button>
                  <div id={`club-preview-${c.id}`} aria-hidden={!isExpanded} inert={!isExpanded} className={cn("grid transition-[grid-template-rows,opacity] duration-300 ease-quad", isExpanded ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")}>
                    <div className="min-h-0 overflow-hidden">
                      <div className="flex gap-4 bg-surface-hover px-4 py-4">
                        <div className="relative size-[72px] shrink-0">
                          <ClubAvatar name={c.name} category={c.category} logoUrl={c.logoUrl} size={64} />
                          <span className="landing-dither-burst" aria-hidden="true" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="eyebrow text-ink-3">{c.category}{deadline ? ` · Apps due ${formatShortDate(deadline)}` : ""}</p>
                          <p className="mt-1 line-clamp-2 text-[13px] leading-5 text-ink-2">{c.shortDescription || `Explore ${c.name} and see whether it fits what you’re looking for.`}</p>
                          <Link href={`/clubs/${c.slug}?from=Landing`} className="mt-2 inline-flex min-h-8 items-center text-[13px] font-semibold text-ink underline decoration-rule-strong underline-offset-4 hover:decoration-ink">
                            View club
                          </Link>
                        </div>
                      </div>
                    </div>
                  </div>
                </section>
              );
            })}
            <div aria-hidden="true" className="pointer-events-none relative -mt-4 h-4 bg-gradient-to-b from-transparent to-surface" />
            <div className="flex items-center justify-between gap-3 border-t border-rule px-4 py-3">
              <span className="meta text-ink-3">{matching.length > results.length ? `+${matching.length - results.length} more clubs` : "Explore the full directory"}</span>
              <Link href="/explore" className="shrink-0 text-[13px] font-semibold text-ink underline decoration-rule-strong underline-offset-4 hover:decoration-ink">Browse all clubs <span aria-hidden="true">→</span></Link>
            </div>
          </div>
        ) : (
          <div className="landing-preview-unavailable" role="status">
            <p>Club listings are temporarily unavailable.</p>
            <Link href="/explore" className="font-medium underline underline-offset-4 hover:text-ink">Browse the directory</Link>
          </div>
        )}
      </div>
    </div>
  );
}

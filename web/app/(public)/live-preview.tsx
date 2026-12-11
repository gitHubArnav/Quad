"use client";
import Link from "next/link";
import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import { ClubRow } from "@/components/quad/ClubRow";
import { controlClass } from "@/components/ui/Field";
import { matchRank } from "@/components/shell/ClubIndex";
import { cn } from "@/lib/cn";
import type { ClubSummary } from "@/lib/types";

/** The "free sample": a real, interactive mini-directory over the cached index. */
export function LivePreview({ clubs }: { clubs: ClubSummary[] | null }) {
  const [q, setQ] = useState("");
  const results = useMemo(() => {
    if (!clubs) return [];
    return clubs
      .map((c) => ({ c, r: matchRank(q, [c.name, c.category, ...c.tags, ...c.majors]) }))
      .filter((x) => x.r >= 0)
      .sort((a, b) => b.r - a.r || a.c.name.localeCompare(b.c.name))
      .slice(0, 5)
      .map((x) => x.c);
  }, [clubs, q]);

  return (
    <div>
      <div className="rounded-lg border border-rule bg-surface p-4 pb-0">
        <div className="mb-3 flex items-baseline justify-between">
          <p className="eyebrow text-ink-3">Club directory</p>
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
        {clubs ? (
          <div className="-mx-4 mt-3 border-t border-rule" aria-live="polite">
            {results.length === 0 && <p className="px-4 py-4 text-[14px] text-ink-3">No clubs match “{q}”</p>}
            {results.map((c, i) => (
              <div key={c.id} className={cn("border-b border-rule last:border-b-0 focus-within:bg-surface-hover", i >= 3 && "hidden md:block")}>
                <ClubRow club={c} compact />
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-4 text-[14px] text-ink-3">
            Couldn&apos;t load clubs.{" "}
            <Link href="/explore" className="font-medium text-blue-700 hover:underline">
              Browse clubs
            </Link>
          </p>
        )}
      </div>
      {clubs && <p className="meta mt-3 text-ink-3">Showing real clubs from the UCLA student organization directory.</p>}
    </div>
  );
}

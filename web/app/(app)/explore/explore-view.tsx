"use client";
import { ArrowUpDown, LayoutGrid, List, Search, SlidersHorizontal, X, Compass } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { ClubCard, ClubRow, CLUB_ROW_GRID } from "@/components/quad/ClubRow";
import { PageContainer, PageHeader } from "@/components/quad/PageHeader";
import { Button } from "@/components/ui/Button";
import { Chip, RemovableChip } from "@/components/ui/Chip";
import { Combobox } from "@/components/ui/Combobox";
import { Dialog } from "@/components/ui/Dialog";
import { controlClass, Toggle } from "@/components/ui/Field";
import { Popover } from "@/components/ui/Menu";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Skeleton } from "@/components/ui/Bits";
import { EmptyState } from "@/components/ui/States";
import { useNow } from "@/components/ui/useNow";
import { cn } from "@/lib/cn";
import {
  MEMBER_FILTERS,
  SEL_FILTERS,
  SORTS,
  TIME_FILTERS,
  activeFilterCount,
  applyFilters,
  parseFilters,
  serializeFilters,
  type ExploreFilters,
} from "@/lib/explore";
import { STATUS_FILTER_LABELS, type RecruitmentStatusKind } from "@/lib/recruitment";
import { DAY_LABELS, QUAD_CATEGORIES, TAG_LABELS } from "@/lib/taxonomy";
import type { ClubSummary } from "@/lib/types";

const PAGE = 30;
const EPOCH = new Date(0);
const VIEW_KEY = "quad:explore-view";

function readView(): "list" | "grid" | null {
  try {
    const v = window.localStorage.getItem(VIEW_KEY);
    return v === "grid" || v === "list" ? v : null;
  } catch {
    return null;
  }
}

export function ExploreView({
  clubs,
  majors,
  signedIn,
  profileMajor,
  excludeGradByDefault,
  scores,
}: {
  clubs: ClubSummary[];
  majors: string[];
  signedIn: boolean;
  profileMajor: string | null;
  excludeGradByDefault: boolean;
  scores: Record<string, number>;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const now = useNow() ?? EPOCH;
  const [filters, setFilters] = useState<ExploreFilters>(() => parseFilters(new URLSearchParams(params.toString()), signedIn));
  const [view, setView] = useState<"list" | "grid">(params.get("view") === "grid" ? "grid" : "list");
  const [limit, setLimit] = useState(PAGE);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [stuck, setStuck] = useState(false);
  const stickySentinel = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  // Restore persisted view preference when the URL doesn't specify one.
  useEffect(() => {
    if (params.get("view")) return;
    const stored = readView();
    if (stored && stored !== view) {
      const t = setTimeout(() => setView(stored), 0);
      return () => clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Back/forward: re-read the URL.
  useEffect(() => {
    const t = setTimeout(() => setFilters(parseFilters(new URLSearchParams(params.toString()), signedIn)), 0);
    return () => clearTimeout(t);
  }, [params, signedIn]);

  // Sync state → URL (search debounced 200ms).
  const syncTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pushUrl = (f: ExploreFilters, v: string, debounce = false) => {
    const qs = serializeFilters(f, v, signedIn);
    const apply = () => {
      if (qs !== params.toString()) router.replace(`${pathname}${qs ? `?${qs}` : ""}`, { scroll: false });
    };
    if (syncTimer.current) clearTimeout(syncTimer.current);
    if (debounce) syncTimer.current = setTimeout(apply, 200);
    else apply();
  };
  const update = (patch: Partial<ExploreFilters>, debounce = false) => {
    const next = { ...filters, ...patch };
    setFilters(next);
    setLimit(PAGE);
    pushUrl(next, view, debounce);
  };

  useEffect(() => {
    const el = stickySentinel.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setStuck(!e.isIntersecting), { rootMargin: "-57px 0px 0px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const ctx = useMemo(() => ({ now, scores, excludeGradByDefault }), [now, scores, excludeGradByDefault]);
  const results = useMemo(() => applyFilters(clubs, filters, ctx), [clubs, filters, ctx]);
  const forCounts = useMemo(() => applyFilters(clubs, filters, ctx, "cat"), [clubs, filters, ctx]);
  const catCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const c of forCounts) m.set(c.category, (m.get(c.category) ?? 0) + 1);
    return m;
  }, [forCounts]);
  const categories = useMemo(() => {
    const present = new Set(clubs.map((c) => c.category));
    return [...QUAD_CATEGORIES.filter((c) => present.has(c)), ...[...present].filter((c) => !(QUAD_CATEGORIES as readonly string[]).includes(c)).sort()];
  }, [clubs]);
  const interestOptions = useMemo(() => {
    const tags = new Set(clubs.flatMap((c) => c.tags));
    return [...tags].filter((t) => TAG_LABELS[t]).sort((a, b) => TAG_LABELS[a].localeCompare(TAG_LABELS[b]));
  }, [clubs]);

  const nActive = activeFilterCount(filters);
  const clearAll = () => update({ q: "", cat: "", major: "", interests: [], time: [], day: [], status: [], sel: [], mem: [], grad: false });
  const total = clubs.length;
  const countLabel = results.length === total ? `${total} clubs` : `${results.length} of ${total} clubs`;
  const tokenCount = activeFilterCount(filters);
  const tokens = tokenCount > 0 ? [<FilterTokens key="t" filters={filters} update={update} />] : [];

  const setViewPersist = (v: "list" | "grid") => {
    setView(v);
    try {
      window.localStorage.setItem(VIEW_KEY, v);
    } catch {
      // ignore
    }
    pushUrl(filters, v);
  };

  return (
    <PageContainer>
      <PageHeader
        title="Explore"
        meta={
          <span aria-live="polite" aria-atomic="true">
            {countLabel}
          </span>
        }
        actions={
          <SegmentedControl
            label="View"
            className="hidden sm:inline-flex"
            value={view}
            onChange={setViewPersist}
            options={[
              { value: "list", label: "List", icon: <List size={14} strokeWidth={1.75} aria-hidden="true" /> },
              { value: "grid", label: "Grid", icon: <LayoutGrid size={14} strokeWidth={1.75} aria-hidden="true" /> },
            ]}
          />
        }
      />

      <div ref={stickySentinel} aria-hidden="true" />
      <div className={cn("sticky top-14 z-10 -mx-4 bg-paper px-4 pb-3 pt-1 md:-mx-6 md:px-6 lg:-mx-8 lg:px-8 xl:-mx-10 xl:px-10", stuck && "border-b border-rule")}>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] max-w-[480px] flex-1">
            <Search size={16} strokeWidth={1.75} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" aria-hidden="true" />
            <label htmlFor="explore-search" className="sr-only">
              Search clubs
            </label>
            <input
              ref={searchRef}
              id="explore-search"
              type="search"
              value={filters.q}
              onChange={(e) => update({ q: e.target.value }, true)}
              placeholder="Search by name, interest or major"
              className={cn(controlClass(), "h-10 pl-9 pr-9 [&::-webkit-search-cancel-button]:hidden")}
            />
            {filters.q && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  update({ q: "" });
                  searchRef.current?.focus();
                }}
                className="absolute right-2 top-1/2 inline-flex size-6 -translate-y-1/2 items-center justify-center rounded-xs text-ink-3 hover:bg-hover-tint"
              >
                <X size={14} strokeWidth={1.75} aria-hidden="true" />
              </button>
            )}
          </div>
          <span className="hidden md:inline-flex">
            <Popover
              label="Filters"
              align="end"
              className="w-[360px]"
              trigger={(p) => (
                <Button {...p} variant="secondary" icon={<SlidersHorizontal size={16} strokeWidth={1.75} aria-hidden="true" />}>
                  {nActive ? `Filters · ${nActive}` : "Filters"}
                </Button>
              )}
            >
              {(close) => (
                <FiltersPanel
                  filters={filters}
                  onChange={(p) => update(p)}
                  majors={majors}
                  profileMajor={profileMajor}
                  interestOptions={interestOptions}
                  footer={
                    <>
                      <Button variant="ghost" onClick={() => update({ major: "", interests: [], time: [], day: [], status: [], sel: [], mem: [], grad: false })}>
                        Clear
                      </Button>
                      <Button variant="primary" onClick={close}>
                        Show {results.length} clubs
                      </Button>
                    </>
                  }
                />
              )}
            </Popover>
          </span>
          <Button className="md:hidden" variant="secondary" icon={<SlidersHorizontal size={16} strokeWidth={1.75} aria-hidden="true" />} onClick={() => setSheetOpen(true)}>
            {nActive ? `Filters · ${nActive}` : "Filters"}
          </Button>
          <label className="relative inline-flex items-center">
            <span className="sr-only">Sort</span>
            <ArrowUpDown size={16} strokeWidth={1.75} className="pointer-events-none absolute left-3 text-ink-3" aria-hidden="true" />
            <select
              value={filters.sort}
              onChange={(e) => update({ sort: e.target.value as ExploreFilters["sort"] })}
              className={cn(controlClass(), "h-9 w-auto appearance-none pl-9 pr-3 text-[14px]")}
            >
              {SORTS.filter((s) => s.key !== "match" || signedIn).map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="scroll-fade-x -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-0.5 md:mx-0 md:flex-wrap md:overflow-visible md:px-0 md:[mask-image:none]">
          <Chip selected={!filters.cat} onClick={() => update({ cat: "" })} count={forCounts.length}>
            All
          </Chip>
          {categories.map((c) => (
            <Chip key={c} selected={filters.cat === c} onClick={() => update({ cat: filters.cat === c ? "" : c })} count={catCounts.get(c) ?? 0}>
              {c}
            </Chip>
          ))}
        </div>
        {tokens.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {tokens}
            <Button variant="link" size="sm" onClick={clearAll}>
              Clear all
            </Button>
          </div>
        )}
      </div>

      <div className="mt-3">
        {results.length === 0 ? (
          <div className="ledger">
            <EmptyState
              icon={Compass}
              title="No clubs match"
              line="Try removing a filter or searching a broader term."
              actions={
                <>
                  <Button variant="primary" onClick={clearAll}>
                    Clear filters
                  </Button>
                  {filters.q && filters.cat && (
                    <Button variant="ghost" onClick={() => update({ cat: "" })}>
                      Search all categories
                    </Button>
                  )}
                </>
              }
            >
              {tokens.length > 0 && <div className="mt-4 flex flex-wrap justify-center gap-2">{tokens}</div>}
            </EmptyState>
          </div>
        ) : view === "grid" ? (
          <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(260px,1fr))]">
            {results.slice(0, limit).map((c) => (
              <ClubCard key={c.id} club={c} from="Explore" />
            ))}
          </div>
        ) : (
          <div className="ledger overflow-hidden">
            <div className={cn("sticky top-0 hidden h-10 bg-surface-sunken px-4 text-ink-3", CLUB_ROW_GRID)} role="presentation">
              <span />
              <span className="eyebrow">Club</span>
              <span className="eyebrow">Recruitment</span>
              <span className="eyebrow">Time</span>
              <span className="eyebrow">Next date</span>
              <span />
            </div>
            {results.slice(0, limit).map((c) => (
              <ClubRow key={c.id} club={c} from="Explore" />
            ))}
          </div>
        )}
        {results.length > limit && (
          <div className="mt-4 flex justify-center">
            <Button variant="secondary" onClick={() => setLimit((l) => l + PAGE)}>
              Load more
            </Button>
          </div>
        )}
      </div>

      <MobileFilters
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        filters={filters}
        onApply={(f) => {
          update(f);
          setSheetOpen(false);
        }}
        majors={majors}
        profileMajor={profileMajor}
        interestOptions={interestOptions}
        countFor={(f) => applyFilters(clubs, f, ctx).length}
      />
    </PageContainer>
  );
}

function toggle<T>(list: T[], v: T): T[] {
  return list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
}

function FilterTokens({ filters: f, update }: { filters: ExploreFilters; update: (p: Partial<ExploreFilters>) => void }) {
  const out: React.ReactNode[] = [];
  if (f.major) out.push(<RemovableChip key="major" label={f.major} onRemove={() => update({ major: "" })}>{f.major}</RemovableChip>);
  for (const i of f.interests) out.push(<RemovableChip key={`i-${i}`} label={TAG_LABELS[i] ?? i} onRemove={() => update({ interests: f.interests.filter((x) => x !== i) })}>{TAG_LABELS[i] ?? i}</RemovableChip>);
  for (const t of f.time) {
    const l = TIME_FILTERS.find((x) => x.key === t)?.label ?? t;
    out.push(<RemovableChip key={`t-${t}`} label={l} onRemove={() => update({ time: f.time.filter((x) => x !== t) })}>{l}</RemovableChip>);
  }
  for (const d of f.day) out.push(<RemovableChip key={`d-${d}`} label={DAY_LABELS[d - 1]} onRemove={() => update({ day: f.day.filter((x) => x !== d) })}>{DAY_LABELS[d - 1]}</RemovableChip>);
  for (const s of f.status) out.push(<RemovableChip key={`s-${s}`} label={STATUS_FILTER_LABELS[s]} onRemove={() => update({ status: f.status.filter((x) => x !== s) })}>{STATUS_FILTER_LABELS[s]}</RemovableChip>);
  for (const s of f.sel) {
    const l = SEL_FILTERS.find((x) => x.key === s)?.label ?? s;
    out.push(<RemovableChip key={`sel-${s}`} label={l} onRemove={() => update({ sel: f.sel.filter((x) => x !== s) })}>{l}</RemovableChip>);
  }
  for (const m of f.mem) {
    const l = MEMBER_FILTERS.find((x) => x.key === m)?.label ?? m;
    out.push(<RemovableChip key={`m-${m}`} label={l} onRemove={() => update({ mem: f.mem.filter((x) => x !== m) })}>{l}</RemovableChip>);
  }
  if (f.grad) out.push(<RemovableChip key="grad" label="Graduate-only included" onRemove={() => update({ grad: false })}>Graduate-only included</RemovableChip>);
  return <>{out}</>;
}

function FilterSection({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <fieldset className="border-t border-rule px-4 py-3 first:border-t-0">
      <legend className="label float-left mb-2 w-full text-ink-2">{label}</legend>
      <div className="clear-both flex flex-wrap gap-2">{children}</div>
    </fieldset>
  );
}

function FiltersPanel({
  filters,
  onChange,
  majors,
  profileMajor,
  interestOptions,
  footer,
}: {
  filters: ExploreFilters;
  onChange: (p: Partial<ExploreFilters>) => void;
  majors: string[];
  profileMajor: string | null;
  interestOptions: string[];
  footer: React.ReactNode;
}) {
  return (
    <div className="flex max-h-[70vh] flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto">
        <FilterSection label="Major">
          <div className="w-full">
            <Combobox
              label="Major"
              hideLabel
              single
              options={majors}
              value={filters.major ? [filters.major] : []}
              onChange={(v) => onChange({ major: v[0] ?? "" })}
              placeholder={filters.major || "Any major"}
            />
            {profileMajor && (
              <div className="mt-2">
                <Chip selected={filters.major === profileMajor} onClick={() => onChange({ major: filters.major === profileMajor ? "" : profileMajor })}>
                  My major
                </Chip>
              </div>
            )}
          </div>
        </FilterSection>
        {interestOptions.length > 0 && (
          <FilterSection label="Interests">
            {interestOptions.map((t) => (
              <Chip key={t} selected={filters.interests.includes(t)} onClick={() => onChange({ interests: toggle(filters.interests, t) })}>
                {TAG_LABELS[t]}
              </Chip>
            ))}
          </FilterSection>
        )}
        <FilterSection label="Time commitment">
          {TIME_FILTERS.map((t) => (
            <Chip key={t.key} selected={filters.time.includes(t.key)} onClick={() => onChange({ time: toggle(filters.time, t.key) })}>
              {t.label}
            </Chip>
          ))}
        </FilterSection>
        <FilterSection label="Meeting day">
          {DAY_LABELS.map((d, i) => (
            <Chip key={d} selected={filters.day.includes(i + 1)} onClick={() => onChange({ day: toggle(filters.day, i + 1) })}>
              {d}
            </Chip>
          ))}
        </FilterSection>
        <FilterSection label="Recruitment status">
          {(Object.keys(STATUS_FILTER_LABELS) as RecruitmentStatusKind[]).map((s) => (
            <Chip key={s} selected={filters.status.includes(s)} onClick={() => onChange({ status: toggle(filters.status, s) })}>
              {STATUS_FILTER_LABELS[s]}
            </Chip>
          ))}
        </FilterSection>
        <FilterSection label="Selectivity">
          {SEL_FILTERS.map((s) => (
            <Chip key={s.key} selected={filters.sel.includes(s.key)} onClick={() => onChange({ sel: toggle(filters.sel, s.key) })}>
              {s.label}
            </Chip>
          ))}
        </FilterSection>
        <FilterSection label="Member type">
          {MEMBER_FILTERS.map((s) => (
            <Chip key={s.key} selected={filters.mem.includes(s.key)} onClick={() => onChange({ mem: toggle(filters.mem, s.key) })}>
              {s.label}
            </Chip>
          ))}
          <label className="mt-1 flex w-full items-center justify-between gap-3 text-[14px] text-ink-2">
            Include graduate-only clubs
            <Toggle label="Include graduate-only clubs" checked={filters.grad} onChange={(v) => onChange({ grad: v })} />
          </label>
        </FilterSection>
      </div>
      <div className="flex shrink-0 justify-end gap-2 border-t border-rule px-4 py-3">{footer}</div>
    </div>
  );
}

function MobileFilters({
  open,
  onClose,
  filters,
  onApply,
  countFor,
  ...rest
}: {
  open: boolean;
  onClose: () => void;
  filters: ExploreFilters;
  onApply: (f: ExploreFilters) => void;
  countFor: (f: ExploreFilters) => number;
  majors: string[];
  profileMajor: string | null;
  interestOptions: string[];
}) {
  const [draft, setDraft] = useState(filters);
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => setDraft(filters), 0);
    return () => clearTimeout(t);
  }, [open, filters]);
  return (
    <Dialog open={open} onClose={onClose} title="Filters" className="md:hidden">
      <div className="-mx-6">
        <FiltersPanel
          {...rest}
          filters={draft}
          onChange={(p) => setDraft((d) => ({ ...d, ...p }))}
          footer={
            <>
              <Button variant="ghost" onClick={() => setDraft((d) => ({ ...d, major: "", interests: [], time: [], day: [], status: [], sel: [], mem: [], grad: false }))}>
                Clear
              </Button>
              <Button variant="primary" onClick={() => onApply(draft)}>
                Show {countFor(draft)} clubs
              </Button>
            </>
          }
        />
      </div>
    </Dialog>
  );
}

export function ExploreSkeleton() {
  return (
    <PageContainer>
      <Skeleton className="h-9 w-40" />
      <Skeleton className="mt-2 h-4 w-24" />
      <div className="mt-6 flex gap-2">
        <Skeleton className="h-10 max-w-[480px] flex-1" />
        <Skeleton className="h-9 w-24" />
        <Skeleton className="h-9 w-36" />
      </div>
      <div className="mt-3 flex gap-2">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-8 w-24" />
        ))}
      </div>
      <div className="ledger mt-4">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="flex h-16 items-center gap-4 px-4">
            <Skeleton className="size-8" />
            <Skeleton className="h-4 flex-1" />
            <Skeleton className="h-[22px] w-32" />
          </div>
        ))}
      </div>
    </PageContainer>
  );
}

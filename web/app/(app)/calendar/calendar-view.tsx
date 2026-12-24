"use client";
import { BellRing, CalendarDays, ChevronLeft, ChevronRight, MoreHorizontal, Plus, RefreshCw, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PageHeader } from "@/components/quad/PageHeader";
import { EVENT_COLORS, EVENT_LABELS, EventRow } from "@/components/quad/EventRow";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Bits";
import { Checkbox } from "@/components/ui/Field";
import { Dialog } from "@/components/ui/Dialog";
import { IconButton } from "@/components/ui/IconButton";
import { Menu, Popover } from "@/components/ui/Menu";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { useToast } from "@/components/ui/Toast";
import { useNow } from "@/components/ui/useNow";
import { cn } from "@/lib/cn";
import {
  addDays,
  dayKey,
  formatDate,
  formatMonth,
  formatTime,
  formatWeekRange,
  monthGrid,
  parseDayKey,
  relativeTime,
  startOfWeekMonday,
  weekdayOfKey,
  zonedParts,
  zonedTimeToUtc,
} from "@/lib/dates";
import type { CalendarItem, PersonalEvent, TrackedClubPost } from "@/lib/types";
import { EventDialog, EventDrawer, type EventDraft } from "./event-dialogs";

type View = "month" | "week" | "agenda" | "posts";
const FILTER_KEY = "quad:calendar-filters";
const TYPES = ["info_session", "general_meeting", "coffee_chat", "interview", "deadline", "recruitment_event", "personal", "reminder"] as const;
const WEEKDAYS = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];
const HOUR_PX = 48;

function shortKey(key: string) {
  const { year, month, day } = parseDayKey(key);
  return formatDate(zonedTimeToUtc(year, month, day, 12)).split(", ")[1];
}

function itemColor(i: CalendarItem) {
  return EVENT_COLORS[i.kind === "reminder" ? "reminder" : i.type] ?? EVENT_COLORS.personal;
}

function EventChip({ item, onOpen, selected, style, className }: { item: CalendarItem; onOpen: () => void; selected?: boolean; style?: React.CSSProperties; className?: string }) {
  const color = itemColor(item);
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onOpen();
      }}
      className={cn("flex w-full min-w-0 items-center gap-1 overflow-hidden rounded-xs border-l-[3px] pl-1 pr-1 text-left text-[12px] font-medium leading-5 text-ink", className)}
      style={{ borderLeftColor: color, backgroundColor: `${color}14`, outline: selected ? `1px solid ${color}` : undefined, ...style }}
      aria-label={`${EVENT_LABELS[item.kind === "reminder" ? "reminder" : item.type]}: ${item.title}${item.allDay ? "" : `, ${formatTime(item.startsAt)}`}`}
    >
      {item.kind === "reminder" && <BellRing size={11} strokeWidth={1.75} className="shrink-0 text-ink-3" aria-hidden="true" />}
      {!item.allDay && item.kind !== "deadline" && <span className="shrink-0 font-mono text-[11px] text-ink-3">{formatTime(item.startsAt).replace(":00", "").replace(" ", "").toLowerCase()}</span>}
      <span className="truncate">{item.kind === "deadline" ? `Due ${formatTime(item.startsAt)} · ${item.clubName ?? item.title}` : item.title}</span>
    </button>
  );
}

function readFilters(): Set<string> {
  try {
    const v = window.localStorage.getItem(FILTER_KEY);
    if (v) return new Set(JSON.parse(v) as string[]);
  } catch {
    // ignore
  }
  return new Set(TYPES);
}

export function CalendarView({
  items,
  personal,
  posts,
  feedUrl,
  google,
}: {
  items: CalendarItem[] | null;
  personal: PersonalEvent[];
  posts: TrackedClubPost[];
  feedUrl: string | null;
  google: { configured: boolean; connected: boolean; status: string | null; lastSyncedAt: string | null };
}) {
  const router = useRouter();
  const params = useSearchParams();
  const toast = useToast();
  const now = useNow();
  const todayKey = now ? dayKey(now) : null;
  const [isMobile, setIsMobile] = useState(false);
  const [isTablet, setIsTablet] = useState(false);
  useEffect(() => {
    const m = window.matchMedia("(max-width: 639px)");
    const t = window.matchMedia("(min-width: 640px) and (max-width: 1023px)");
    const set = () => {
      setIsMobile(m.matches);
      setIsTablet(t.matches);
    };
    const tm = setTimeout(set, 0);
    m.addEventListener("change", set);
    t.addEventListener("change", set);
    return () => {
      clearTimeout(tm);
      m.removeEventListener("change", set);
      t.removeEventListener("change", set);
    };
  }, []);

  const urlView = params.get("view") as View | null;
  const view: View = urlView && ["month", "week", "agenda", "posts"].includes(urlView) ? urlView : isMobile ? "agenda" : isTablet ? "week" : "month";
  const anchor = params.get("date") ?? todayKey ?? dayKey(new Date(0));
  const setParams = useCallback(
    (patch: Record<string, string | null>, push = false) => {
      const p = new URLSearchParams(params.toString());
      for (const [k, v] of Object.entries(patch)) {
        if (v === null) p.delete(k);
        else p.set(k, v);
      }
      const url = `/calendar${p.toString() ? `?${p}` : ""}`;
      if (push) window.history.pushState(null, "", url);
      else window.history.replaceState(null, "", url);
    },
    [params],
  );

  const [filters, setFilters] = useState<Set<string>>(new Set(TYPES));
  useEffect(() => {
    const t = setTimeout(() => setFilters(readFilters()), 0);
    return () => clearTimeout(t);
  }, []);
  const toggleFilter = (t: string) => {
    const next = new Set(filters);
    if (next.has(t)) next.delete(t);
    else next.add(t);
    setFilters(next);
    try {
      window.localStorage.setItem(FILTER_KEY, JSON.stringify([...next]));
    } catch {
      // ignore
    }
  };

  const visible = useMemo(() => (items ?? []).filter((i) => filters.has(i.kind === "reminder" ? "reminder" : i.type)), [items, filters]);
  const byDay = useMemo(() => {
    const m = new Map<string, CalendarItem[]>();
    for (const i of visible) {
      const k = dayKey(i.startsAt);
      m.set(k, [...(m.get(k) ?? []), i]);
    }
    for (const list of m.values()) list.sort((a, b) => Number(b.allDay) - Number(a.allDay) || a.startsAt.localeCompare(b.startsAt));
    return m;
  }, [visible]);

  // Event drawer + dialog state (URL-driven drawer)
  const eventKey = params.get("event");
  const openItem = eventKey ? (items ?? []).find((i) => i.key === eventKey) : undefined;
  const [dialog, setDialog] = useState<{ open: boolean; draft: EventDraft | null }>({ open: params.get("new") === "1", draft: null });
  const [dayPopover, setDayPopover] = useState<string | null>(null);

  const step = (dir: 1 | -1) => {
    const { year, month } = parseDayKey(anchor);
    if (view === "month") {
      const d = new Date(Date.UTC(year, month - 1 + dir, 1));
      setParams({ date: `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-01` });
    } else if (view === "week") setParams({ date: addDays(anchor, dir * (isMobile ? 3 : 7)) });
    else setParams({ date: addDays(anchor, dir * 60) });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName) || document.querySelector("dialog[open]")) return;
      if (t.closest("[data-month-grid]")) return;
      if (e.key === "ArrowLeft") step(-1);
      if (e.key === "ArrowRight") step(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const rangeLabel = (() => {
    const { year, month } = parseDayKey(anchor);
    if (view === "posts") return "Posts from tracked clubs";
    if (view === "month") return formatMonth(year, month);
    if (view === "week") return isMobile ? `${shortKey(anchor)} – ${shortKey(addDays(anchor, 2))}` : formatWeekRange(startOfWeekMonday(anchor));
    return `From ${formatDate(zonedTimeToUtc(year, month, parseDayKey(anchor).day, 12))}`;
  })();

  const newEventAt = (key: string, hour?: number, endHour?: number) => {
    const { year, month, day } = parseDayKey(key);
    const start = hour !== undefined ? zonedTimeToUtc(year, month, day, hour) : zonedTimeToUtc(year, month, day, 12);
    const end = endHour !== undefined ? zonedTimeToUtc(year, month, day, endHour) : hour !== undefined ? zonedTimeToUtc(year, month, day, hour + 1) : null;
    setDialog({ open: true, draft: { startsAt: start.toISOString(), endsAt: end?.toISOString() ?? null, allDay: hour === undefined } as EventDraft });
  };

  const syncNow = async () => {
    const res = await fetch("/api/google/sync", { method: "POST" }).then((r) => r.json()).catch(() => null);
    if (!res) return toast({ message: "Couldn't sync. Try again.", tone: "error" });
    toast({ message: res.failed ? `Sync finished with ${res.failed} issues` : `Synced ${res.synced} events` });
    router.refresh();
  };

  const filterList = (
    <div className="grid gap-2">
      {TYPES.map((t) => (
        <Checkbox
          key={t}
          checked={filters.has(t)}
          onChange={() => toggleFilter(t)}
          label={
            <span className="flex items-center gap-2">
              <span aria-hidden="true" className="size-2.5 rounded-xs" style={{ backgroundColor: EVENT_COLORS[t] }} />
              {t === "deadline" ? "Deadlines" : t === "reminder" ? "Reminders" : EVENT_LABELS[t]}
            </span>
          }
        />
      ))}
    </div>
  );

  const googleBlock = google.connected ? (
    <p className="meta text-ink-3">
      Google Calendar · {google.status === "error" ? <span className="text-danger-700">Sync issue</span> : `Synced ${google.lastSyncedAt && now ? relativeTime(google.lastSyncedAt, now) : "—"}`}
      <br />
      <button type="button" onClick={syncNow} className="mt-1 text-blue-700 hover:underline">
        Sync now
      </button>
    </p>
  ) : google.configured ? (
    <ButtonLink href="/settings#calendar" variant="secondary" size="sm" icon={<RefreshCw size={14} strokeWidth={1.75} aria-hidden="true" />}>
      Connect Google Calendar
    </ButtonLink>
  ) : null;

  const overflow = (
    <Menu
      label="Calendar options"
      items={[
        { label: "Download .ics", onSelect: () => (window.location.assign("/api/calendar/download")) },
        ...(feedUrl
          ? [
              {
                label: "Subscribe (copy feed link)",
                onSelect: async () => {
                  try {
                    await navigator.clipboard.writeText(feedUrl);
                    toast({ message: "Copied" });
                  } catch {
                    window.prompt("Copy this feed link", feedUrl);
                  }
                },
              },
            ]
          : []),
        { label: "Calendar settings", onSelect: () => router.push("/settings#calendar") },
      ]}
      trigger={(p) => (
        <button {...p} type="button" aria-label="More calendar options" className="inline-flex size-8 items-center justify-center rounded-sm text-ink-3 hover:bg-hover-tint hover:text-ink">
          <MoreHorizontal size={16} strokeWidth={1.75} aria-hidden="true" />
        </button>
      )}
    />
  );

  return (
    <>
      <PageHeader
        title="Calendar"
        actions={
          <>
            {view !== "posts" && <Button variant="secondary" size="sm" onClick={() => todayKey && setParams({ date: todayKey })} className="hidden sm:inline-flex">
              Today
            </Button>}
            {view !== "posts" && <span className="hidden items-center sm:flex">
              <IconButton label={`Previous ${view === "month" ? "month" : view === "week" ? "week" : "range"}`} onClick={() => step(-1)}>
                <ChevronLeft size={16} strokeWidth={1.75} />
              </IconButton>
              <IconButton label={`Next ${view === "month" ? "month" : view === "week" ? "week" : "range"}`} onClick={() => step(1)}>
                <ChevronRight size={16} strokeWidth={1.75} />
              </IconButton>
            </span>}
            <h2 className="h2 hidden min-w-[150px] sm:block" aria-live="polite">
              {rangeLabel}
            </h2>
            <SegmentedControl
              label="Calendar view"
              value={view}
              onChange={(v) => setParams({ view: v })}
              options={[
                { value: "month", label: "Month" },
                { value: "week", label: "Week" },
                { value: "agenda", label: "Agenda" },
                { value: "posts", label: "Posts" },
              ]}
            />
            {view !== "posts" && <span className="xl:hidden">
              <Popover
                label="Filter"
                align="end"
                className="w-[240px] p-4"
                trigger={(p) => <Button {...p} variant="secondary" size="sm" icon={<SlidersHorizontal size={14} strokeWidth={1.75} aria-hidden="true" />}>Filter</Button>}
              >
                {filterList}
              </Popover>
            </span>}
            {view !== "posts" && <Button variant="primary" size="sm" className="hidden sm:inline-flex" icon={<Plus size={16} strokeWidth={1.75} aria-hidden="true" />} onClick={() => setDialog({ open: true, draft: null })}>
              Add event
            </Button>}
            {overflow}
          </>
        }
      />
      {view !== "posts" && <div className="mb-4 flex items-center justify-between sm:hidden">
        <h2 className="h2" aria-live="polite">
          {rangeLabel}
        </h2>
        <span className="flex">
          <IconButton label="Previous" onClick={() => step(-1)}>
            <ChevronLeft size={16} strokeWidth={1.75} />
          </IconButton>
          <IconButton label="Next" onClick={() => step(1)}>
            <ChevronRight size={16} strokeWidth={1.75} />
          </IconButton>
        </span>
      </div>}

      <div className="flex gap-6">
        {view !== "posts" && <aside className="hidden w-[240px] shrink-0 xl:block" aria-label="Calendar tools">
          <MiniMonth anchor={anchor} todayKey={todayKey} byDay={byDay} onPick={(k) => setParams({ date: k })} />
          <h3 className="eyebrow mb-2 mt-6 text-ink-3">Show</h3>
          {filterList}
          <div className="mt-6 border-t border-rule pt-4">{googleBlock}</div>
        </aside>}
        <div className="min-w-0 flex-1">
          {items === null ? (
            <ErrorState thing="your calendar" onRetry={() => router.refresh()} />
          ) : view === "posts" ? (
            posts.length ? <div className="grid gap-4">{posts.map((post) => <article key={post.id} className="overflow-hidden rounded-md border border-rule bg-surface">{post.imageUrl && <img src={post.imageUrl} alt="" loading="lazy" className="max-h-[360px] w-full object-cover" />}<div className="p-4 md:p-5"><p className="meta text-ink-3">{post.clubName} · {formatDate(post.publishedAt)}</p><h3 className="h3 mt-1">{post.title}</h3><p className="mt-3 whitespace-pre-line text-[15px] leading-6 text-ink-2">{post.body}</p><div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-[14px] font-semibold"><Link href={`/clubs/${post.clubSlug}#post-${post.id}`} className="text-blue-700 hover:underline">View post</Link><Link href={`/clubs/${post.clubSlug}`} className="text-ink-2 hover:underline">Club profile</Link>{post.linkUrl && <a href={post.linkUrl} target="_blank" rel="noreferrer" className="text-blue-700 hover:underline">More info</a>}</div></div></article>)}</div> : <EmptyState icon={CalendarDays} title="No posts from tracked clubs yet" line="When a tracked club publishes an update, it will appear here." />
          ) : view === "month" ? (
            <MonthGrid anchor={anchor} todayKey={todayKey} byDay={byDay} isMobile={isMobile} onOpen={(i) => setParams({ event: i.key }, true)} onDay={setDayPopover} onEmpty={(k) => newEventAt(k)} onMonth={step} openKey={eventKey} />
          ) : view === "week" ? (
            <WeekGrid anchor={anchor} days={isMobile ? 3 : 7} todayKey={todayKey} byDay={byDay} now={now} onOpen={(i) => setParams({ event: i.key }, true)} onCreate={newEventAt} />
          ) : (
            <Agenda anchor={anchor} byDay={byDay} onOpen={(i) => setParams({ event: i.key }, true)} />
          )}
        </div>
      </div>

      {view !== "posts" && <button
        type="button"
        aria-label="Add event"
        onClick={() => setDialog({ open: true, draft: null })}
        className="fixed bottom-[calc(72px+env(safe-area-inset-bottom))] right-4 z-20 inline-flex size-12 items-center justify-center rounded-[999px] bg-blue-600 text-white shadow-primary sm:hidden"
      >
        <Plus size={20} strokeWidth={1.75} aria-hidden="true" />
      </button>}

      <Dialog open={Boolean(dayPopover)} onClose={() => setDayPopover(null)} title={dayPopover ? formatDate(zonedTimeToUtc(parseDayKey(dayPopover).year, parseDayKey(dayPopover).month, parseDayKey(dayPopover).day, 12)) : ""}>
        <div className="grid gap-1 pb-4">
          {(dayPopover ? (byDay.get(dayPopover) ?? []) : []).map((i) => (
            <EventChip
              key={i.key}
              item={i}
              className="h-8 text-[13px]"
              onOpen={() => {
                setDayPopover(null);
                setParams({ event: i.key }, true);
              }}
            />
          ))}
          {dayPopover && !(byDay.get(dayPopover) ?? []).length && <p className="text-[14px] text-ink-3">No events.</p>}
          {dayPopover && (
            <Button
              variant="ghost"
              size="sm"
              className="mt-2 justify-start"
              icon={<Plus size={14} strokeWidth={1.75} aria-hidden="true" />}
              onClick={() => {
                const k = dayPopover;
                setDayPopover(null);
                newEventAt(k);
              }}
            >
              Add event
            </Button>
          )}
        </div>
      </Dialog>

      {openItem && (
        <EventDrawer
          item={openItem}
          personal={openItem.kind === "personal_event" ? personal.find((p) => p.id === openItem.sourceId) : undefined}
          googleConnected={google.connected}
          onClose={() => setParams({ event: null }, true)}
          onEdit={(p) => {
            setParams({ event: null }, true);
            setDialog({ open: true, draft: { ...p } });
          }}
        />
      )}
      <EventDialog open={dialog.open} draft={dialog.draft} onClose={() => (setDialog({ open: false, draft: null }), params.get("new") && setParams({ new: null }))} />
    </>
  );
}

function MiniMonth({ anchor, todayKey, byDay, onPick }: { anchor: string; todayKey: string | null; byDay: Map<string, CalendarItem[]>; onPick: (k: string) => void }) {
  const { year, month } = parseDayKey(anchor);
  const cells = monthGrid(year, month);
  return (
    <div>
      <p className="label mb-2 text-ink">{formatMonth(year, month)}</p>
      <div className="grid grid-cols-7 gap-y-1 text-center">
        {WEEKDAYS.map((d) => (
          <span key={d} className="text-[10px] font-bold text-ink-4">
            {d[0]}
          </span>
        ))}
        {cells.map((c) => (
          <button
            key={c.key}
            type="button"
            onClick={() => onPick(c.key)}
            aria-label={c.key}
            className={cn(
              "relative mx-auto flex size-7 items-center justify-center rounded-sm font-mono text-[12px]",
              c.inMonth ? "text-ink-2" : "text-ink-4",
              c.key === anchor && "bg-blue-100 text-blue-900",
              c.key === todayKey && "font-medium text-ink ring-2 ring-gold-500 ring-inset",
            )}
          >
            {parseDayKey(c.key).day}
            {byDay.has(c.key) && <span aria-hidden="true" className="absolute bottom-0.5 size-1 rounded-[999px] bg-ink-3" />}
          </button>
        ))}
      </div>
    </div>
  );
}

function MonthGrid({
  anchor,
  todayKey,
  byDay,
  isMobile,
  onOpen,
  onDay,
  onEmpty,
  onMonth,
  openKey,
}: {
  anchor: string;
  todayKey: string | null;
  byDay: Map<string, CalendarItem[]>;
  isMobile: boolean;
  onOpen: (i: CalendarItem) => void;
  onDay: (k: string) => void;
  onEmpty: (k: string) => void;
  onMonth: (d: 1 | -1) => void;
  openKey: string | null;
}) {
  const { year, month } = parseDayKey(anchor);
  const cells = monthGrid(year, month);
  const [focusKey, setFocusKey] = useState<string>(anchor);
  const [tapped, setTapped] = useState<string | null>(null);
  const refs = useRef(new Map<string, HTMLDivElement>());
  const effectiveFocus = cells.some((c) => c.key === focusKey) ? focusKey : (cells.find((c) => c.key === todayKey)?.key ?? cells.find((c) => c.inMonth)!.key);

  const moveFocus = (k: string) => {
    setFocusKey(k);
    if (!cells.some((c) => c.key === k)) {
      onMonth(k > cells[41].key ? 1 : -1);
    }
    requestAnimationFrame(() => refs.current.get(k)?.focus());
  };

  return (
    <div>
      <div
        role="grid"
        aria-label={formatMonth(year, month)}
        data-month-grid
        className="overflow-hidden rounded-md border border-rule bg-surface"
        onKeyDown={(e) => {
          const k = effectiveFocus;
          const map: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
          if (map[e.key] !== undefined) {
            e.preventDefault();
            moveFocus(addDays(k, map[e.key]));
          } else if (e.key === "Home") {
            e.preventDefault();
            moveFocus(startOfWeekMonday(k));
          } else if (e.key === "End") {
            e.preventDefault();
            moveFocus(addDays(startOfWeekMonday(k), 6));
          } else if (e.key === "PageUp" || e.key === "PageDown") {
            e.preventDefault();
            onMonth(e.key === "PageUp" ? -1 : 1);
          } else if (e.key === "Enter") {
            e.preventDefault();
            onDay(k);
          }
        }}
      >
        <div role="row" className="grid grid-cols-7 border-b border-rule bg-surface-sunken">
          {WEEKDAYS.map((d) => (
            <span key={d} role="columnheader" className="eyebrow px-2 py-1.5 text-ink-3">
              {isMobile ? d[0] : d}
            </span>
          ))}
        </div>
        {Array.from({ length: 6 }, (_, w) => (
          <div key={w} role="row" className="grid grid-cols-7">
            {cells.slice(w * 7, w * 7 + 7).map((c) => {
              const list = byDay.get(c.key) ?? [];
              const day = parseDayKey(c.key).day;
              const isToday = c.key === todayKey;
              return (
                <div
                  key={c.key}
                  role="gridcell"
                  ref={(el) => {
                    if (el) refs.current.set(c.key, el);
                  }}
                  tabIndex={c.key === effectiveFocus ? 0 : -1}
                  aria-selected={c.key === effectiveFocus}
                  aria-label={`${c.key}, ${list.length} ${list.length === 1 ? "event" : "events"}`}
                  onFocus={() => setFocusKey(c.key)}
                  onClick={() => (isMobile ? setTapped(c.key) : list.length === 0 ? onEmpty(c.key) : undefined)}
                  className={cn(
                    "min-h-[56px] border-r border-t border-rule p-1 text-left outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-500 md:min-h-[96px] lg:min-h-[112px] [&:nth-child(7)]:border-r-0",
                    w === 0 && "border-t-0",
                    !isMobile && list.length === 0 && "cursor-pointer hover:bg-surface-hover",
                    tapped === c.key && "bg-blue-50",
                  )}
                >
                  <span
                    className={cn(
                      "mb-1 inline-flex size-[22px] items-center justify-center rounded-[999px] font-mono text-[12px]",
                      c.inMonth ? "text-ink-2" : "text-ink-4",
                      isToday && "font-medium text-ink ring-2 ring-gold-500 ring-inset",
                    )}
                  >
                    {day}
                  </span>
                  {isMobile ? (
                    list.length > 0 && (
                      <span className="flex flex-wrap gap-0.5" aria-hidden="true">
                        {list.slice(0, 4).map((i) => (
                          <span key={i.key} className="size-1.5 rounded-[999px]" style={{ backgroundColor: itemColor(i) }} />
                        ))}
                      </span>
                    )
                  ) : (
                    <div className="grid gap-0.5">
                      {list.slice(0, 3).map((i) => (
                        <EventChip key={i.key} item={i} onOpen={() => onOpen(i)} selected={openKey === i.key} className="h-5" />
                      ))}
                      {list.length > 3 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDay(c.key);
                          }}
                          className="text-left text-[12px] font-medium text-blue-700 hover:underline"
                        >
                          +{list.length - 3} more
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>
      {isMobile && tapped && (
        <div className="ledger mt-4">
          {(byDay.get(tapped) ?? []).length === 0 ? (
            <p className="px-4 py-3 text-[14px] text-ink-3">No events on this day.</p>
          ) : (
            (byDay.get(tapped) ?? []).map((i) => (
              <EventRow key={i.key} title={i.title} type={i.kind === "reminder" ? "reminder" : i.type} startsAt={i.startsAt} endsAt={i.endsAt} allDay={i.allDay} clubName={i.clubName} location={i.location} reminder={i.kind === "reminder"} onOpen={() => onOpen(i)} />
            ))
          )}
        </div>
      )}
    </div>
  );
}

type Placed = { item: CalendarItem; top: number; height: number; col: number; cols: number };

function layoutDay(list: CalendarItem[]): Placed[] {
  const timed = list.filter((i) => !i.allDay && i.kind !== "deadline");
  const blocks = timed
    .map((item) => {
      const p = zonedParts(item.startsAt);
      const start = p.hour * 60 + p.minute;
      const end = item.endsAt ? Math.max(start + 15, start + (new Date(item.endsAt).getTime() - new Date(item.startsAt).getTime()) / 60000) : start + (item.kind === "reminder" ? 15 : 30);
      return { item, start, end: Math.min(end, 24 * 60) };
    })
    .sort((a, b) => a.start - b.start || b.end - a.end);
  const out: Placed[] = [];
  let group: typeof blocks = [];
  let groupEnd = -1;
  const flush = () => {
    const colsEnd: number[] = [];
    const assigned = group.map((b) => {
      let col = colsEnd.findIndex((e) => e <= b.start);
      if (col === -1) {
        col = colsEnd.length;
        colsEnd.push(b.end);
      } else colsEnd[col] = b.end;
      return { b, col };
    });
    for (const { b, col } of assigned) out.push({ item: b.item, top: (b.start / 60) * HOUR_PX, height: Math.max(((b.end - b.start) / 60) * HOUR_PX, 18), col, cols: colsEnd.length });
    group = [];
  };
  for (const b of blocks) {
    if (b.start >= groupEnd && group.length) flush();
    group.push(b);
    groupEnd = Math.max(groupEnd, b.end);
  }
  if (group.length) flush();
  return out;
}

function WeekGrid({
  anchor,
  days,
  todayKey,
  byDay,
  now,
  onOpen,
  onCreate,
}: {
  anchor: string;
  days: number;
  todayKey: string | null;
  byDay: Map<string, CalendarItem[]>;
  now: Date | null;
  onOpen: (i: CalendarItem) => void;
  onCreate: (key: string, hour?: number, endHour?: number) => void;
}) {
  const start = days === 7 ? startOfWeekMonday(anchor) : anchor;
  const keys = Array.from({ length: days }, (_, i) => addDays(start, i));
  const scroller = useRef<HTMLDivElement>(null);
  const drag = useRef<{ key: string; startHour: number } | null>(null);
  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = 7 * HOUR_PX;
  }, []);
  const nowParts = now ? zonedParts(now) : null;
  const hourFromEvent = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return Math.max(0, Math.min(23, Math.floor((e.clientY - rect.top) / HOUR_PX)));
  };
  return (
    <div className="overflow-hidden rounded-md border border-rule bg-surface">
      <div className="grid border-b border-rule bg-surface-sunken" style={{ gridTemplateColumns: `56px repeat(${days}, minmax(0,1fr))` }}>
        <span />
        {keys.map((k) => (
          <div key={k} className="px-2 py-1.5">
            <span className="eyebrow text-ink-3">{WEEKDAYS[weekdayOfKey(k) - 1]}</span>{" "}
            <span className={cn("font-mono text-[12px]", k === todayKey ? "font-medium text-ink" : "text-ink-2")}>{parseDayKey(k).day}</span>
          </div>
        ))}
      </div>
      <div className="grid border-b border-rule" style={{ gridTemplateColumns: `56px repeat(${days}, minmax(0,1fr))` }}>
        <span className="meta self-center px-2 text-ink-4">All day</span>
        {keys.map((k) => (
          <div key={k} className="grid min-h-7 gap-0.5 border-l border-rule p-0.5">
            {(byDay.get(k) ?? [])
              .filter((i) => i.allDay || i.kind === "deadline")
              .map((i) => (
                <EventChip key={i.key} item={i} onOpen={() => onOpen(i)} className="h-5" />
              ))}
          </div>
        ))}
      </div>
      <div ref={scroller} className="relative max-h-[calc(16*48px)] overflow-y-auto">
        <div className="grid" style={{ gridTemplateColumns: `56px repeat(${days}, minmax(0,1fr))`, height: 24 * HOUR_PX }}>
          <div className="relative">
            {Array.from({ length: 24 }, (_, h) => (
              <span key={h} className="meta absolute right-2 -translate-y-1/2 text-ink-4" style={{ top: h * HOUR_PX }}>
                {h === 0 ? "" : new Intl.DateTimeFormat("en-US", { hour: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(2000, 0, 1, h)))}
              </span>
            ))}
          </div>
          {keys.map((k) => {
            const placed = layoutDay(byDay.get(k) ?? []);
            return (
              <div
                key={k}
                className="relative cursor-cell border-l border-rule"
                onPointerDown={(e) => {
                  if ((e.target as HTMLElement).closest("button")) return;
                  drag.current = { key: k, startHour: hourFromEvent(e) };
                }}
                onPointerUp={(e) => {
                  if (!drag.current || (e.target as HTMLElement).closest("button")) return;
                  const endHour = hourFromEvent(e);
                  const s = Math.min(drag.current.startHour, endHour);
                  const en = Math.max(drag.current.startHour, endHour) + 1;
                  drag.current = null;
                  onCreate(k, s, en);
                }}
              >
                {Array.from({ length: 23 }, (_, h) => (
                  <span key={h} aria-hidden="true" className="pointer-events-none absolute inset-x-0 h-px bg-rule" style={{ top: (h + 1) * HOUR_PX }} />
                ))}
                {placed.map((p) => (
                  <EventChip
                    key={p.item.key}
                    item={p.item}
                    onOpen={() => onOpen(p.item)}
                    className="absolute items-start py-0.5"
                    style={{ top: p.top, height: p.height, left: `${(p.col / p.cols) * 100}%`, width: `calc(${100 / p.cols}% - 2px)` }}
                  />
                ))}
                {k === todayKey && nowParts && (
                  <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 z-10 h-px bg-gold-500" style={{ top: ((nowParts.hour * 60 + nowParts.minute) / 60) * HOUR_PX }}>
                    <span className="absolute -left-[3px] -top-[2.5px] size-1.5 rounded-[999px] bg-gold-500" />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function Agenda({ anchor, byDay, onOpen }: { anchor: string; byDay: Map<string, CalendarItem[]>; onOpen: (i: CalendarItem) => void }) {
  const [span, setSpan] = useState(60);
  const days = Array.from({ length: span }, (_, i) => addDays(anchor, i)).filter((k) => byDay.has(k));
  if (days.length === 0) {
    return (
      <div className="ledger">
        <EmptyState
          icon={CalendarDays}
          title="No events in the next 60 days."
          line="Track clubs to see their dates here."
          actions={
            <Link href="/explore" className="inline-flex h-9 items-center rounded-sm bg-blue-600 px-3.5 text-[14px] font-medium text-white shadow-primary hover:bg-blue-700">
              Explore clubs
            </Link>
          }
        />
      </div>
    );
  }
  return (
    <div>
      {days.map((k) => {
        const { year, month, day } = parseDayKey(k);
        const label = formatDate(zonedTimeToUtc(year, month, day, 12));
        return (
          <section key={k} aria-label={label} className="mb-4">
            <h3 className="sticky top-14 z-[5] flex items-baseline gap-2 bg-paper py-1.5">
              <span className="eyebrow text-ink-3">{WEEKDAYS[weekdayOfKey(k) - 1]}</span>
              <span className="h3 text-ink">{label.split(", ")[1]}</span>
            </h3>
            <div className="ledger">
              {(byDay.get(k) ?? []).map((i) => (
                <EventRow
                  key={i.key}
                  title={i.title}
                  type={i.kind === "reminder" ? "reminder" : i.type}
                  startsAt={i.startsAt}
                  endsAt={i.endsAt}
                  allDay={i.allDay}
                  clubName={i.clubName}
                  location={i.location}
                  reminder={i.kind === "reminder"}
                  onOpen={() => onOpen(i)}
                />
              ))}
            </div>
          </section>
        );
      })}
      <div className="flex justify-center">
        <Button variant="secondary" onClick={() => setSpan((s) => s + 60)}>
          Load more
        </Button>
      </div>
    </div>
  );
}

export function CalendarSkeleton() {
  // Fixed chip positions so nothing jumps when the real grid arrives.
  const chipCells = new Set([3, 11, 17, 24]);
  return (
    <div aria-busy="true">
      <Skeleton className="h-9 w-40" />
      <div className="mt-6 overflow-hidden rounded-md border border-rule bg-surface">
        <div className="h-7 border-b border-rule bg-surface-sunken" />
        <div className="grid grid-cols-7">
          {Array.from({ length: 42 }, (_, i) => (
            <div key={i} className="min-h-[96px] border-r border-t border-rule p-1 lg:min-h-[112px]">
              <Skeleton className="h-4 w-5" />
              {chipCells.has(i) && <Skeleton className="mt-2 h-5 w-full" />}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

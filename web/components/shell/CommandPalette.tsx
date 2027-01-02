"use client";
import { ArrowRight, CalendarDays, ClipboardList, Compass, Download, KanbanSquare, Plus, RefreshCw, Search, Settings, Sparkle, User, SlidersHorizontal, SunMoon, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Dialog } from "@/components/ui/Dialog";
import { Kbd } from "@/components/ui/Bits";
import { cn } from "@/lib/cn";
import { ClubAvatar } from "@/components/quad/ClubBits";
import { matchRank, useClubIndex, type PaletteClub } from "./ClubIndex";

type Row = { key: string; group: string; label: string; meta?: string; icon?: ReactNode; run: () => void };

/** ⌘K / Ctrl K / "/" command palette: clubs, pages, actions (Part 6.5). */
export function CommandPalette({
  open,
  onClose,
  googleConnected,
  googleConfigured,
  mode = "default",
  onTrackClub,
}: {
  open: boolean;
  onClose: () => void;
  googleConnected: boolean;
  googleConfigured: boolean;
  mode?: "default" | "track";
  onTrackClub?: (club: PaletteClub) => void;
}) {
  const clubs = useClubIndex();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => {
      setQuery("");
      setActive(0);
    }, 0);
    return () => clearTimeout(t);
  }, [open]);

  const go = (href: string) => {
    onClose();
    router.push(href);
  };

  const rows = useMemo<Row[]>(() => {
    const clubRows: Row[] = clubs
      .map((c) => ({ c, r: matchRank(query, [c.name, c.category, ...c.tags]) }))
      .filter((x) => x.r >= 0 && (query.trim() || mode === "track"))
      .sort((a, b) => b.r - a.r || a.c.name.localeCompare(b.c.name))
      .slice(0, mode === "track" ? 8 : 6)
      .map(({ c }) => ({
        key: `club-${c.id}`,
        group: "Clubs",
        label: c.name,
        meta: c.category,
        icon: <ClubAvatar name={c.name} category={c.category} logoUrl={c.logoUrl} size={24} />,
        run: () => {
          if (mode === "track" && onTrackClub) {
            onClose();
            onTrackClub(c);
          } else go(`/clubs/${c.slug}`);
        },
      }));
    if (mode === "track") return clubRows;
    const pages: Row[] = [
      { key: "p-fy", group: "Pages", label: "Dashboard", icon: <Sparkle size={16} strokeWidth={1.75} />, run: () => go("/for-you") },
      { key: "p-ex", group: "Pages", label: "Explore", icon: <Compass size={16} strokeWidth={1.75} />, run: () => go("/explore") },
      { key: "p-ap", group: "Pages", label: "Applicant Portal", icon: <ClipboardList size={16} strokeWidth={1.75} />, run: () => go("/applications") },
      { key: "p-tr", group: "Pages", label: "Tracker", icon: <KanbanSquare size={16} strokeWidth={1.75} />, run: () => go("/tracker") },
      { key: "p-ca", group: "Pages", label: "Calendar", icon: <CalendarDays size={16} strokeWidth={1.75} />, run: () => go("/calendar") },
      { key: "p-pr", group: "Pages", label: "Profile", icon: <User size={16} strokeWidth={1.75} />, run: () => go("/profile") },
      { key: "p-apr", group: "Pages", label: "Appearance", icon: <SunMoon size={16} strokeWidth={1.75} />, run: () => go("/appearance") },
      { key: "p-se", group: "Pages", label: "Settings", icon: <Settings size={16} strokeWidth={1.75} />, run: () => go("/settings") },
    ].filter((p) => matchRank(query, [p.label]) >= 0);
    const actions: Row[] = [
      { key: "a-ev", group: "Actions", label: "Add personal event", icon: <Plus size={16} strokeWidth={1.75} />, run: () => go("/calendar?new=1") },
      ...(!googleConnected && googleConfigured
        ? [{ key: "a-gc", group: "Actions", label: "Connect Google Calendar", icon: <RefreshCw size={16} strokeWidth={1.75} />, run: () => go("/settings#calendar") }]
        : []),
      {
        key: "a-ics",
        group: "Actions",
        label: "Download .ics",
        icon: <Download size={16} strokeWidth={1.75} />,
        run: () => {
          onClose();
          window.location.assign("/api/calendar/download");
        },
      },
      { key: "a-int", group: "Actions", label: "Edit interests", icon: <SlidersHorizontal size={16} strokeWidth={1.75} />, run: () => go("/profile#interests") },
    ].filter((a) => matchRank(query, [a.label]) >= 0);
    return [...clubRows, ...pages.slice(0, 8), ...actions.slice(0, 6)];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clubs, query, mode, googleConnected, googleConfigured]);

  const groups = [...new Set(rows.map((r) => r.group))];
  const safeActive = Math.min(active, Math.max(rows.length - 1, 0));

  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${safeActive}"]`)?.scrollIntoView({ block: "nearest" });
  }, [safeActive]);

  return (
    <Dialog open={open} onClose={onClose} title="Search" variant="palette">
      <div className="flex h-full flex-col md:max-h-[60vh]">
        <div className="flex h-[52px] shrink-0 items-center gap-3 border-b border-rule px-4">
          <Search size={16} strokeWidth={1.75} className="text-ink-3" aria-hidden="true" />
          <input
            autoFocus
            role="combobox"
            aria-expanded="true"
            aria-autocomplete="list"
            aria-controls="palette-list"
            aria-activedescendant={rows[safeActive] ? `palette-${rows[safeActive].key}` : undefined}
            aria-label={mode === "track" ? "Search clubs to track" : "Search clubs, pages, actions"}
            placeholder={mode === "track" ? "Search clubs to track" : "Search clubs, pages, actions"}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActive((a) => Math.min(a + 1, rows.length - 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActive((a) => Math.max(a - 1, 0));
              } else if (e.key === "Enter") {
                e.preventDefault();
                rows[safeActive]?.run();
              } else if (e.key === "Tab") {
                e.preventDefault();
                const current = rows[safeActive]?.group;
                const gi = groups.indexOf(current ?? "");
                const nextGroup = groups[(gi + (e.shiftKey ? -1 : 1) + groups.length) % groups.length];
                const idx = rows.findIndex((r) => r.group === nextGroup);
                if (idx >= 0) setActive(idx);
              }
            }}
            className="h-full flex-1 bg-transparent text-[16px] text-ink outline-none placeholder:text-ink-4"
          />
          {query && <button type="button" aria-label="Clear search" onClick={() => { setQuery(""); setActive(0); }} className="inline-flex size-8 items-center justify-center rounded-full text-ink-3 hover:bg-hover-tint hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"><X size={15} aria-hidden="true" /></button>}
          <Kbd className="hidden md:inline-flex">Esc</Kbd>
          <button type="button" onClick={onClose} className="text-[14px] font-medium text-blue-700 md:hidden">
            Cancel
          </button>
        </div>
        <div ref={listRef} id="palette-list" role="listbox" aria-label="Results" className="min-h-0 flex-1 overflow-y-auto p-2">
          {rows.length === 0 && <p className="px-3 py-6 text-center text-[14px] text-ink-3">No results for “{query}”</p>}
          {groups.map((g) => (
            <div key={g} role="group" aria-label={g} className="mb-1">
              <p className="eyebrow px-3 pb-1 pt-2 text-ink-3">{g}</p>
              {rows.map((r, i) =>
                r.group !== g ? null : (
                  <div
                    key={r.key}
                    id={`palette-${r.key}`}
                    data-index={i}
                    role="option"
                    aria-selected={i === safeActive}
                    onMouseMove={() => setActive(i)}
                    onClick={() => r.run()}
                    className={cn("flex h-10 cursor-pointer items-center gap-3 rounded-sm px-3 text-[14px] text-ink-2", i === safeActive && "bg-blue-100 text-ink")}
                  >
                    <span className="flex w-6 justify-center text-ink-3">{r.icon}</span>
                    <span className="min-w-0 flex-1 truncate font-medium">{r.label}</span>
                    {r.meta && <span className="meta shrink-0 text-ink-3">{r.meta}</span>}
                    {i === safeActive && <ArrowRight size={14} strokeWidth={1.75} className="text-ink-3" aria-hidden="true" />}
                  </div>
                ),
              )}
            </div>
          ))}
        </div>
      </div>
    </Dialog>
  );
}

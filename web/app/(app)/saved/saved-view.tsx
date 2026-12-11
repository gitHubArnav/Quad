"use client";
import { Bookmark, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { addClubEventToCalendar } from "@/app/(app)/actions/calendar";
import { commitmentMidpoint, SectionHeader } from "@/components/quad/ClubBits";
import { SaveButton } from "@/components/quad/ClubActions";
import { ClubRow } from "@/components/quad/ClubRow";
import { PageHeader } from "@/components/quad/PageHeader";
import { useUserState } from "@/components/quad/UserState";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Bits";
import { IconButton } from "@/components/ui/IconButton";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { useToast } from "@/components/ui/Toast";
import { useNow } from "@/components/ui/useNow";
import { relativeTime } from "@/lib/dates";
import type { ClubSummary } from "@/lib/types";

type LegacyNotes = { ids: string[]; notes: Record<string, string> } | null;

function readLegacy(): LegacyNotes {
  try {
    const ids = window.localStorage.getItem("quad:saved-clubs");
    const notes = window.localStorage.getItem("quad:club-notes");
    if (!ids && !notes) return null;
    const parsedIds: unknown = ids ? JSON.parse(ids) : [];
    const parsedNotes: unknown = notes ? JSON.parse(notes) : {};
    return {
      ids: Array.isArray(parsedIds) ? parsedIds.filter((x): x is string => typeof x === "string") : [],
      notes: parsedNotes && typeof parsedNotes === "object" && !Array.isArray(parsedNotes) ? (parsedNotes as Record<string, string>) : {},
    };
  } catch {
    return null;
  }
}

/** One-time banner for data saved in the old browser-only Quad (Part 11.9). */
function LegacyBanner() {
  const toast = useToast();
  const [legacy, setLegacy] = useState<LegacyNotes>(null);
  useEffect(() => {
    const t = setTimeout(() => setLegacy(readLegacy()), 0);
    return () => clearTimeout(t);
  }, []);
  if (!legacy) return null;
  const notes = Object.entries(legacy.notes).filter(([, v]) => v.trim());
  const text = notes.map(([id, n]) => `${id}: ${n}`).join("\n\n");
  return (
    <div className="mb-6 rounded-md border border-rule bg-surface p-4">
      <p className="text-[14px] leading-5 text-ink-2">
        You had clubs saved in this browser from the old Quad. They were sample clubs and can&apos;t be moved, but your notes are below.
      </p>
      {notes.length > 0 && (
        <pre className="meta mt-3 max-h-48 overflow-auto whitespace-pre-wrap rounded-sm bg-surface-sunken p-3 text-ink-2">{text}</pre>
      )}
      <div className="mt-3 flex gap-2">
        {notes.length > 0 && (
          <Button
            variant="secondary"
            size="sm"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(text);
                toast({ message: "Copied" });
              } catch {
                window.prompt("Copy notes", text);
              }
            }}
          >
            Copy notes
          </Button>
        )}
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            try {
              window.localStorage.removeItem("quad:saved-clubs");
              window.localStorage.removeItem("quad:club-notes");
            } catch {
              // ignore
            }
            setLegacy(null);
          }}
        >
          Dismiss
        </Button>
      </div>
    </div>
  );
}

export function SavedView({ clubs, savedAt, loadError }: { clubs: ClubSummary[]; savedAt: Record<string, string | null>; loadError: boolean }) {
  const state = useUserState();
  const router = useRouter();
  const toast = useToast();
  const now = useNow();
  const [filter, setFilter] = useState<"all" | "not" | "tracking">("all");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [selectMode, setSelectMode] = useState(false);
  const [, startTransition] = useTransition();

  const saved = useMemo(
    () =>
      clubs
        .filter((c) => state.saved.has(c.id))
        .sort((a, b) => (savedAt[b.id] ?? "").localeCompare(savedAt[a.id] ?? "") || a.name.localeCompare(b.name)),
    [clubs, state.saved, savedAt],
  );
  const shown = saved.filter((c) => (filter === "all" ? true : filter === "tracking" ? state.tracked.has(c.id) : !state.tracked.has(c.id)));
  const mids = saved.map((c) => commitmentMidpoint(c.commitmentMin, c.commitmentMax));
  const known = mids.filter((m): m is number => m !== null);
  const unknown = mids.length - known.length;
  const hours = Math.round(known.reduce((a, b) => a + b, 0));

  const similar = useMemo(() => {
    if (!saved.length) return [];
    const savedCats = new Set(saved.map((c) => c.category));
    const savedTags = new Set(saved.flatMap((c) => c.tags));
    return clubs
      .filter((c) => !state.saved.has(c.id) && !state.dismissed.has(c.id))
      .map((c) => ({ c, tagOverlap: c.tags.filter((t) => savedTags.has(t)).length, cat: savedCats.has(c.category) }))
      .filter((x) => x.cat || x.tagOverlap >= 2)
      .sort((a, b) => Number(b.cat) * 2 + b.tagOverlap - (Number(a.cat) * 2 + a.tagOverlap) || a.c.name.localeCompare(b.c.name))
      .slice(0, 4)
      .map((x) => x.c);
  }, [clubs, saved, state.saved, state.dismissed]);

  const toggleSel = (id: string) => setSelected((s) => (s.has(id) ? new Set([...s].filter((x) => x !== id)) : new Set([...s, id])));

  const addAllEvents = (club: ClubSummary) => {
    startTransition(async () => {
      // Club events are fetched server-side by the action via the club's cycles; pass the club id list.
      const res = await fetch(`/api/clubs/${club.id}/events`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
      const ids: string[] = res?.ids ?? [];
      if (!ids.length) {
        toast({ message: `No dates listed for ${club.name} yet` });
        return;
      }
      const out = await addClubEventToCalendar(ids);
      toast(out.ok ? { message: `Added ${ids.length} ${ids.length === 1 ? "date" : "dates"} to your calendar` } : { message: `Couldn't add ${club.name} dates. Try again.`, tone: "error" });
    });
  };

  if (loadError) return <ErrorState thing="saved clubs" onRetry={() => router.refresh()} />;

  return (
    <>
      <PageHeader
        title="Saved"
        meta={
          saved.length
            ? `${saved.length} ${saved.length === 1 ? "club" : "clubs"}${known.length ? ` · ${hours} hrs/week if you joined all` : ""}${unknown ? ` (${unknown} unknown)` : ""}`
            : undefined
        }
        actions={
          saved.length > 0 ? (
            <SegmentedControl
              label="Filter saved clubs"
              value={filter}
              onChange={setFilter}
              options={[
                { value: "all", label: "All" },
                { value: "not", label: "Not tracking" },
                { value: "tracking", label: "Tracking" },
              ]}
            />
          ) : undefined
        }
      />
      {hours >= 11 && (
        <p className="-mt-3 mb-6 rounded-md bg-gold-100 px-3 py-2 text-[14px] text-gold-700">That&apos;s 11+ hrs a week across saved clubs. Track the ones you&apos;re serious about.</p>
      )}
      <LegacyBanner />

      {saved.length === 0 ? (
        <div className="ledger">
          <EmptyState
            icon={Bookmark}
            title="No saved clubs"
            line="Tap the bookmark on any club to keep it here."
            actions={
              <>
                <ButtonLink href="/explore" variant="primary">
                  Explore clubs
                </ButtonLink>
                <ButtonLink href="/for-you" variant="ghost">
                  See your matches
                </ButtonLink>
              </>
            }
          />
        </div>
      ) : shown.length === 0 ? (
        <div className="ledger px-4 py-4 text-[14px] text-ink-3">No clubs in this view.</div>
      ) : (
        <div className="ledger">
          {shown.map((c) => (
            <ClubRow
              key={c.id}
              club={c}
              from="Saved"
              leading={
                <input
                  type="checkbox"
                  aria-label={`Select ${c.name}`}
                  checked={selected.has(c.id)}
                  onChange={() => toggleSel(c.id)}
                  className={`relative z-10 mt-2 size-4 shrink-0 accent-[var(--blue-600)] md:mt-0 ${selectMode || selected.size ? "" : "hidden md:block md:opacity-0 md:group-hover:opacity-100 md:focus:opacity-100"}`}
                />
              }
              extra={<span className="meta hidden text-ink-3 xl:inline">{savedAt[c.id] && now ? relativeTime(savedAt[c.id]!, now) : ""}</span>}
              menuItems={[
                { label: "Open club page", onSelect: () => router.push(`/clubs/${c.slug}?from=Saved`) },
                ...(!state.tracked.has(c.id) ? [{ label: "Track", onSelect: () => void state.track(c) }] : []),
                { label: "Add all events to calendar", onSelect: () => addAllEvents(c) },
                { label: "Select", onSelect: () => (setSelectMode(true), toggleSel(c.id)) },
                { type: "divider" as const },
                { label: "Remove from saved", danger: true, onSelect: () => state.unsave(c, { stopTracking: false }) },
              ]}
            />
          ))}
        </div>
      )}

      {similar.length > 0 && (
        <section aria-labelledby="similar" className="mt-10">
          <SectionHeader id="similar" title="Similar to your saved clubs" />
          <div className="ledger">
            {similar.map((c) => (
              <ClubRow key={c.id} club={c} compact from="Saved" extra={<SaveButton club={c} size="sm" />} />
            ))}
          </div>
        </section>
      )}

      {selected.size > 0 && (
        <div role="region" aria-label="Bulk actions" className="anim-toast fixed inset-x-4 bottom-[calc(72px+env(safe-area-inset-bottom))] z-30 mx-auto flex max-w-[480px] items-center gap-2 rounded-md bg-ink px-3 py-2 text-white shadow-pop md:bottom-6">
          <span className="meta flex-1">{selected.size} selected</span>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              for (const id of selected) {
                const c = clubs.find((x) => x.id === id);
                if (c && !state.tracked.has(id)) void state.track(c);
              }
              setSelected(new Set());
            }}
          >
            Track
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              for (const id of selected) {
                const c = clubs.find((x) => x.id === id);
                if (c) state.unsave(c, { stopTracking: state.tracked.has(id) });
              }
              setSelected(new Set());
            }}
          >
            Remove
          </Button>
          <IconButton label="Clear selection" tooltip={false} className="text-white hover:bg-white/10 hover:text-white" onClick={() => (setSelected(new Set()), setSelectMode(false))}>
            <X size={16} strokeWidth={1.75} />
          </IconButton>
        </div>
      )}
    </>
  );
}

export function SavedSkeleton() {
  return (
    <div aria-busy="true">
      <Skeleton className="h-9 w-32" />
      <Skeleton className="mt-2 h-4 w-60" />
      <div className="ledger mt-6">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="flex h-16 items-center gap-4 px-4">
            <Skeleton className="size-8" />
            <Skeleton className="h-4 flex-1" />
            <Skeleton className="h-[22px] w-32" />
          </div>
        ))}
      </div>
    </div>
  );
}

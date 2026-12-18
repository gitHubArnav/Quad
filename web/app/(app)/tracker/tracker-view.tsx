"use client";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type KeyboardCoordinateGetter,
} from "@dnd-kit/core";
import { ArrowDown, ArrowUp, BellRing, KanbanSquare, Plus, Rows3, Rows4 } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useOptimistic, useState, useTransition } from "react";
import { setStatus } from "@/app/(app)/actions/tracker";
import { ClubAvatar } from "@/components/quad/ClubBits";
import { PageHeader } from "@/components/quad/PageHeader";
import { TrackerCard, nextAction } from "@/components/quad/TrackerCard";
import { useUserState } from "@/components/quad/UserState";
import { useShell } from "@/components/shell/AppShell";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Bits";
import { Chip } from "@/components/ui/Chip";
import { ConfirmDialog, Dialog } from "@/components/ui/Dialog";
import { Toggle } from "@/components/ui/Field";
import { IconButton } from "@/components/ui/IconButton";
import { Menu, type MenuItem } from "@/components/ui/Menu";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { CountdownChip, STAGE_COLORS, STAGE_LABELS, StatusPill } from "@/components/ui/Status";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { useToast } from "@/components/ui/Toast";
import { useNow } from "@/components/ui/useNow";
import { cn } from "@/lib/cn";
import { formatDate, formatTime, relativeTime } from "@/lib/dates";
import { nextDeadline } from "@/lib/recruitment";
import type { ClubSummary, Reminder, ResultOutcome, StatusHistory, TrackerEntry, TrackerStatus } from "@/lib/types";
import { EntryDrawer } from "./entry-drawer";

const APP_STAGES: TrackerStatus[] = ["interested", "applied", "coffee_chat", "interview", "result"];
const OPEN_STAGES: TrackerStatus[] = ["interested", "attended", "member"];
const OUTCOMES: ResultOutcome[] = ["accepted", "waitlisted", "rejected", "withdrawn"];
const OUTCOME_ORDER: Record<string, number> = { accepted: 0, waitlisted: 1, rejected: 2, withdrawn: 3 };
const DENSITY_KEY = "quad:tracker-density";

export type Row = { entry: TrackerEntry; club: ClubSummary };
type Move = { entryId: string; status: TrackerStatus; outcome: ResultOutcome | null };

function stageOrder(e: TrackerEntry) {
  const list = e.pipeline === "application" ? APP_STAGES : OPEN_STAGES;
  return list.indexOf(e.status) * 10 + (e.resultOutcome ? OUTCOME_ORDER[e.resultOutcome] : 0);
}

/** Keyboard dragging jumps between columns (droppables) instead of pixel nudges. */
const columnCoordinates: KeyboardCoordinateGetter = (event, { context }) => {
  const { active, droppableRects, droppableContainers, collisionRect } = context;
  if (!active || !collisionRect) return undefined;
  const dir = event.code === "ArrowRight" ? 1 : event.code === "ArrowLeft" ? -1 : 0;
  if (!dir) return undefined;
  event.preventDefault();
  const lane = (active.data.current as { lane?: string } | undefined)?.lane;
  const columns = droppableContainers
    .getEnabled()
    .filter((c) => (c.data.current as { lane?: string } | undefined)?.lane === lane)
    .map((c) => ({ id: c.id, rect: droppableRects.get(c.id) }))
    .filter((c): c is { id: typeof c.id; rect: NonNullable<typeof c.rect> } => Boolean(c.rect))
    .sort((a, b) => a.rect.left - b.rect.left);
  const cx = collisionRect.left + collisionRect.width / 2;
  const current = columns.findIndex((c) => cx >= c.rect.left && cx <= c.rect.left + c.rect.width);
  const target = columns[Math.max(0, Math.min(columns.length - 1, (current === -1 ? 0 : current) + dir))];
  if (!target) return undefined;
  return { x: target.rect.left + 8, y: target.rect.top + 8 };
};

function DraggableCard({ row, lane, children }: { row: Row; lane: string; children: (p: { dragging: boolean; attrs: Record<string, unknown> }) => React.ReactNode }) {
  const clubDecidesStage = row.entry.pipeline === "application";
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: row.entry.id, data: { lane }, disabled: clubDecidesStage });
  return (
    <div
      ref={setNodeRef}
      style={transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`, zIndex: 30, position: "relative" } : undefined}
      {...listeners}
      {...attributes}
      aria-roledescription={clubDecidesStage ? undefined : "Draggable card"}
      aria-label={`${row.club.name}, ${STAGE_LABELS[row.entry.status]}${clubDecidesStage ? ". Stage is updated by the club." : ". Press Space to pick up."}`}
      className="rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
    >
      {children({ dragging: isDragging, attrs: {} })}
    </div>
  );
}

function Column({
  id,
  lane,
  stage,
  rows,
  hint,
  onAdd,
  showAdd = true,
  renderCard,
  footer,
  empty,
}: {
  id: string;
  lane: string;
  stage: TrackerStatus;
  rows: Row[];
  hint?: boolean;
  onAdd: () => void;
  showAdd?: boolean;
  renderCard: (r: Row) => React.ReactNode;
  footer?: React.ReactNode;
  empty?: boolean;
}) {
  const { setNodeRef, isOver } = useDroppable({ id, data: { lane, stage } });
  const color = STAGE_COLORS[stage === "result" ? "accepted" : stage];
  return (
    <div className="flex min-w-[260px] flex-1 snap-start flex-col">
      <div className="mb-2 flex h-8 items-center gap-2">
        <span aria-hidden="true" className="size-1.5 rounded-[999px]" style={{ backgroundColor: stage === "result" ? "var(--ink-3)" : color }} />
        <h3 className="h3">{STAGE_LABELS[stage]}</h3>
        <span className="meta text-ink-3">{rows.length}</span>
        {showAdd && <IconButton label={`Track a club into ${STAGE_LABELS[stage]}`} size="sm" className="ml-auto" onClick={onAdd}><Plus size={16} strokeWidth={1.75} /></IconButton>}
      </div>
      <div
        ref={setNodeRef}
        className={cn(
          "flex min-h-[240px] flex-1 flex-col gap-2 rounded-md p-2 transition-colors",
          empty ? "border border-dashed border-rule-strong bg-surface-sunken/60" : "bg-surface-sunken",
          isOver && "outline-2 outline-blue-500",
        )}
      >
        {rows.map(renderCard)}
        {hint && <p className="px-2 py-3 text-center text-[13px] text-ink-4">Drag here when you hear back</p>}
        {footer}
      </div>
    </div>
  );
}

export function TrackerView({
  entries,
  clubs,
  reminders,
  history,
  loadError,
}: {
  entries: TrackerEntry[];
  clubs: ClubSummary[];
  reminders: Reminder[];
  history: StatusHistory[];
  savedClubIds: string[];
  loadError: boolean;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const toast = useToast();
  const shell = useShell();
  const user = useUserState();
  const now = useNow();
  const [, startTransition] = useTransition();
  const clubById = useMemo(() => new Map(clubs.map((c) => [c.id, c])), [clubs]);

  const [optimistic, applyMove] = useOptimistic(entries, (state: TrackerEntry[], m: Move) =>
    state.map((e) => (e.id === m.entryId ? { ...e, status: m.status, resultOutcome: m.outcome } : e)),
  );
  const rows: Row[] = optimistic.map((entry) => ({ entry, club: clubById.get(entry.clubId)! })).filter((r) => r.club);
  const rowByEntryId = new Map(rows.map((row) => [row.entry.id, row]));
  const latestUpdates = [...history].reverse().filter((item) => item.source === "club" || item.source === "application").filter((item) => rowByEntryId.has(item.entryId)).slice(0, 5);

  // View: URL ?view=; default board on desktop, table on mobile.
  const urlView = params.get("view");
  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 639px)");
    const set = () => setIsMobile(mq.matches);
    const t = setTimeout(set, 0);
    mq.addEventListener("change", set);
    return () => {
      clearTimeout(t);
      mq.removeEventListener("change", set);
    };
  }, []);
  const view: "board" | "table" = urlView === "table" || urlView === "board" ? urlView : isMobile ? "table" : "board";
  const setView = (v: "board" | "table") => {
    const p = new URLSearchParams(params.toString());
    p.set("view", v);
    window.history.replaceState(null, "", `/tracker?${p}`);
  };

  const entryId = params.get("entry");
  const openEntry = (id: string) => {
    const p = new URLSearchParams(params.toString());
    p.set("entry", id);
    window.history.pushState(null, "", `/tracker?${p}`);
  };
  const closeEntry = () => {
    const p = new URLSearchParams(params.toString());
    p.delete("entry");
    window.history.pushState(null, "", `/tracker${p.toString() ? `?${p}` : ""}`);
  };
  const entryHref = (id: string) => {
    const p = new URLSearchParams(params.toString());
    p.set("entry", id);
    return `/tracker?${p}`;
  };

  const [resultPick, setResultPick] = useState<{ entryId: string } | null>(null);
  const [backConfirm, setBackConfirm] = useState<Move | null>(null);
  const [showArchived, setShowArchived] = useState(false);

  const commitMove = useCallback(
    (m: Move) => {
      const row = rows.find((r) => r.entry.id === m.entryId);
      if (row?.entry.pipeline === "application") return;
      startTransition(async () => {
        applyMove(m);
        const res = await setStatus({ entryId: m.entryId, status: m.status, outcome: m.outcome });
        if (!res.ok) toast({ message: `Couldn't update ${row?.club.name ?? "club"}. Try again.`, tone: "error" });
      });
    },
    [rows, applyMove, toast],
  );

  const requestMove = (entryIdArg: string, status: TrackerStatus, outcome: ResultOutcome | null = null) => {
    const row = rows.find((r) => r.entry.id === entryIdArg);
    if (!row) return;
    if (row.entry.pipeline === "application") return;
    if (status === "result" && !outcome) {
      setResultPick({ entryId: entryIdArg });
      return;
    }
    if (row.entry.status === status && row.entry.resultOutcome === outcome) return;
    const list = OPEN_STAGES;
    const backwards = list.indexOf(status) < list.indexOf(row.entry.status) && !(status === "result");
    if (backwards) {
      setBackConfirm({ entryId: entryIdArg, status, outcome });
      return;
    }
    commitMove({ entryId: entryIdArg, status, outcome });
  };

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor, { coordinateGetter: columnCoordinates }));
  const nameOf = (id: string | number) => rows.find((r) => r.entry.id === id)?.club.name ?? "Card";
  const stageOf = (id: string | number | undefined) => (id ? STAGE_LABELS[String(id).split(":")[1]] ?? "" : "");
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${nameOf(active.id)}.`,
    onDragOver: ({ active, over }) => (over ? `${nameOf(active.id)} is over ${stageOf(over.id)}.` : `${nameOf(active.id)} is not over a column.`),
    onDragEnd: ({ active, over }) => (over ? `${nameOf(active.id)} moved to ${stageOf(over.id)}.` : `${nameOf(active.id)} dropped.`),
    onDragCancel: ({ active }) => `Moving ${nameOf(active.id)} was cancelled.`,
  };
  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over) return;
    const stage = String(e.over.id).split(":")[1] as TrackerStatus;
    requestMove(String(e.active.id), stage);
  };

  const remindersByEntry = useMemo(() => {
    const m = new Map<string, Reminder[]>();
    for (const r of reminders) if (r.entryId) m.set(r.entryId, [...(m.get(r.entryId) ?? []), r]);
    return m;
  }, [reminders]);

  const menuFor = (r: Row): MenuItem[] => {
    if (r.entry.pipeline === "application") {
      return [
        { label: "Open", onSelect: () => openEntry(r.entry.id) },
        { label: "Open application portal", onSelect: () => router.push("/applications") },
        { type: "divider" },
        { label: "Open club page", onSelect: () => router.push(`/clubs/${r.club.slug}?from=Tracker`) },
      ];
    }
    const stages = OPEN_STAGES;
    return [
      { label: "Open", onSelect: () => openEntry(r.entry.id) },
      {
        type: "submenu",
        label: "Move to",
        items: [
          ...stages.map((s) => ({ label: STAGE_LABELS[s], current: r.entry.status === s, onSelect: () => requestMove(r.entry.id, s) })),
        ],
      },
      { label: "Withdraw", onSelect: () => commitMove({ entryId: r.entry.id, status: "result", outcome: "withdrawn" }) },
      { type: "divider" },
      { label: "Open club page", onSelect: () => router.push(`/clubs/${r.club.slug}?from=Tracker`) },
    ];
  };

  const card = (r: Row, lane: string) => (
    <DraggableCard key={r.entry.id} row={r} lane={lane}>
      {({ dragging }) => (
        <TrackerCard
          entry={r.entry}
          club={r.club}
          reminders={remindersByEntry.get(r.entry.id)}
          href={entryHref(r.entry.id)}
          dragging={dragging}
          menuItems={menuFor(r)}
          onDeadlineHint={r.entry.pipeline === "application" ? undefined : (choice) => (choice === "applied" ? requestMove(r.entry.id, "applied") : commitMove({ entryId: r.entry.id, status: "result", outcome: "withdrawn" }))}
          onClick={(e) => {
            if ((e.target as HTMLElement).closest("a")) {
              e.preventDefault();
              openEntry(r.entry.id);
            }
          }}
        />
      )}
    </DraggableCard>
  );

  const trackInto = (stage: TrackerStatus, pipeline: "application" | "open") => {
    const initialStage = pipeline === "application" ? "interested" : stage;
    shell.openPalette("track", async (c) => {
      const id = await user.track({ id: c.id, name: c.name, selectivity: c.selectivity }, pipeline);
      if (id && initialStage !== "interested") {
        if (initialStage === "result") setResultPick({ entryId: id });
        else await setStatus({ entryId: id, status: initialStage });
      }
      router.refresh();
    });
  };

  // Summary strip
  const active = rows.filter((r) => r.entry.status !== "result" && r.entry.status !== "member");
  const applied = rows.filter((r) => r.entry.pipeline === "application" && ["applied", "coffee_chat", "interview", "result"].includes(r.entry.status) && r.entry.resultOutcome !== "withdrawn");
  const interviews = rows.filter((r) => r.entry.interviewAt && now && new Date(r.entry.interviewAt) > now);
  const pending = rows.filter((r) => r.entry.status === "interview");
  const weekly = rows
    .filter((r) => r.entry.resultOutcome === "accepted" || r.entry.status === "member")
    .map((r) => (r.club.commitmentMin === null && r.club.commitmentMax === null ? null : ((r.club.commitmentMin ?? r.club.commitmentMax!) + (r.club.commitmentMax ?? r.club.commitmentMin!)) / 2))
    .filter((x): x is number => x !== null)
    .reduce((a, b) => a + b, 0);

  const selected = entryId ? rows.find((r) => r.entry.id === entryId) : undefined;

  if (loadError) return <ErrorState thing="your tracker" onRetry={() => router.refresh()} />;

  const appRows = rows.filter((r) => r.entry.pipeline === "application");
  const openRows = rows.filter((r) => r.entry.pipeline === "open");
  const archivedCutoff = now ? now.getTime() - 30 * 86_400_000 : 0;
  const isArchived = (r: Row) => (r.entry.resultOutcome === "rejected" || r.entry.resultOutcome === "withdrawn") && new Date(r.entry.updatedAt).getTime() < archivedCutoff;
  const nextStageHint = (stages: TrackerStatus[], lane: Row[]) =>
    lane.length === 1 ? stages[Math.min(stages.indexOf(lane[0].entry.status) + 1, stages.length - 1)] : null;

  const savedNotTracked = clubs.filter((c) => user.saved.has(c.id) && !user.tracked.has(c.id));

  return (
    <>
      <PageHeader
        title="Tracker"
        actions={
          <>
            <SegmentedControl
              label="View"
              value={view}
              onChange={setView}
              options={[
                { value: "board", label: "Board" },
                { value: "table", label: "Table" },
              ]}
            />
            <Button variant="primary" size="sm" onClick={() => trackInto("interested", "application")}>
              Track a club
            </Button>
          </>
        }
      />

      <div className="mb-6 flex h-[72px] overflow-x-auto rounded-md border border-rule bg-surface">
        {[
          ["TRACKING", active.length],
          ["APPLIED", applied.length],
          ["INTERVIEWS", interviews.length],
          ["DECISIONS PENDING", pending.length],
        ].map(([label, value], i) => (
          <div key={String(label)} className={cn("flex min-w-[140px] flex-1 flex-col justify-center px-4", i > 0 && "border-l border-rule")}>
            <span className="eyebrow text-ink-3">{label}</span>
            <span className="display-s tnum text-ink">{value}</span>
          </div>
        ))}
        <div className="hidden min-w-[140px] flex-1 flex-col justify-center border-l border-rule px-4 xl:flex">
          <span className="eyebrow text-ink-3">WEEKLY LOAD</span>
          <span className={cn("display-s tnum", weekly >= 11 ? "text-gold-700" : "text-ink")}>{Math.round(weekly)} hrs</span>
        </div>
      </div>

      {latestUpdates.length > 0 && (
        <section aria-label="Application updates" className="mb-6 rounded-md border border-blue-200 bg-blue-50/70 p-4 md:p-5">
          <div className="flex items-center gap-2"><BellRing size={17} className="text-blue-700" aria-hidden="true" /><h2 className="text-[15px] font-semibold text-ink">Application updates</h2></div>
          <ul className="mt-3 grid gap-2">
            {latestUpdates.map((item) => {
              const row = rowByEntryId.get(item.entryId)!;
              const decision = item.outcome ? STAGE_LABELS[item.outcome] : STAGE_LABELS[item.toStatus];
              return <li key={item.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-blue-100 pt-2 text-[13px] text-ink-2"><span><strong>{row.club.name}</strong> · {item.source === "club" ? `The club updated your application to ${decision}.` : "Your submission was added to the tracker."}</span><span className="meta text-ink-3">{now ? relativeTime(item.changedAt, now) : formatDate(item.changedAt)}</span></li>;
            })}
          </ul>
        </section>
      )}

      {view === "board" ? (
        <>
          {rows.length === 0 && (
            <div className="mb-4 rounded-md border border-rule bg-surface p-4 md:p-5">
              <EmptyState
                icon={KanbanSquare}
                title="Nothing tracked yet"
                line="Track clubs you're applying to and move them along as you hear back."
                actions={
                  <>
                    <ButtonLink href="/for-you" variant="primary">Find clubs</ButtonLink>
                    {savedNotTracked.length > 0 && (
                      <Menu
                        label="Saved clubs"
                        align="start"
                        items={savedNotTracked.slice(0, 12).map((c) => ({ label: c.name, onSelect: () => void user.track(c) }))}
                        trigger={(p) => <Button {...p} variant="ghost">Track a saved club</Button>}
                      />
                    )}
                  </>
                }
              />
            </div>
          )}
          <DndContext sensors={sensors} onDragEnd={onDragEnd} accessibility={{ announcements }}>
            <div className="flex snap-x gap-3 overflow-x-auto pb-2">
              {APP_STAGES.map((s) => {
                let lane = appRows.filter((r) => r.entry.status === s);
                if (s === "result") lane = lane.sort((a, b) => (OUTCOME_ORDER[a.entry.resultOutcome ?? ""] ?? 9) - (OUTCOME_ORDER[b.entry.resultOutcome ?? ""] ?? 9));
                const archived = s === "result" ? lane.filter(isArchived) : [];
                const visible = s === "result" && !showArchived ? lane.filter((r) => !isArchived(r)) : lane;
                return (
                  <Column
                    key={s}
                    id={`app:${s}`}
                    lane="app"
                    stage={s}
                    rows={visible}
                    empty={rows.length === 0}
                    hint={false}
                    onAdd={() => trackInto("interested", "application")}
                    showAdd={s === "interested"}
                    renderCard={(r) => card(r, "app")}
                    footer={
                      archived.length > 0 ? (
                        <button type="button" onClick={() => setShowArchived((v) => !v)} className="mt-1 text-[13px] font-medium text-ink-3 hover:text-ink">
                          {showArchived ? "Hide archived" : `Archived (${archived.length})`}
                        </button>
                      ) : null
                    }
                  />
                );
              })}
            </div>
          </DndContext>
          {openRows.length > 0 && (
            <section aria-labelledby="open-lane" className="mt-8">
              <h2 id="open-lane" className="h2 mb-3">
                Open clubs
              </h2>
              <div className="flex snap-x gap-3 overflow-x-auto pb-2">
                {OPEN_STAGES.map((s) => (
                  <Column
                    key={s}
                    id={`open:${s}`}
                    lane="open"
                    stage={s}
                    rows={openRows.filter((r) => r.entry.status === s)}
                    hint={nextStageHint(OPEN_STAGES, openRows) === s && openRows[0]?.entry.status !== s}
                    onAdd={() => trackInto(s, "open")}
                    renderCard={(r) => card(r, "open")}
                  />
                ))}
              </div>
            </section>
          )}
        </>
      ) : (
        <TrackerTable rows={rows} reminders={remindersByEntry} onOpen={openEntry} onStage={requestMove} initialStage={params.get("stage")} isArchived={isArchived} />
      )}

      <Dialog open={Boolean(resultPick)} onClose={() => setResultPick(null)} title="Pick a result">
        <div className="grid gap-2 pb-4">
          {OUTCOMES.map((o) => (
            <button
              key={o}
              type="button"
              onClick={() => {
                const id = resultPick!.entryId;
                setResultPick(null);
                commitMove({ entryId: id, status: "result", outcome: o });
              }}
              className="flex h-11 items-center rounded-md border border-rule px-3 text-left hover:border-ink-3"
            >
              <StatusPill stage={o} />
            </button>
          ))}
        </div>
      </Dialog>
      <ConfirmDialog
        open={Boolean(backConfirm)}
        onClose={() => setBackConfirm(null)}
        title={backConfirm ? `Move back to ${STAGE_LABELS[backConfirm.status]}?` : ""}
        confirmLabel="Move back"
        onConfirm={() => {
          if (backConfirm) commitMove(backConfirm);
          setBackConfirm(null);
        }}
      />
      {selected && (
        <EntryDrawer
          key={selected.entry.id}
          row={selected}
          history={history.filter((h) => h.entryId === selected.entry.id)}
          onClose={closeEntry}
          onStage={(s, o) => requestMove(selected.entry.id, s, o ?? null)}
        />
      )}
    </>
  );
}

type SortKey = "club" | "status" | "deadline" | "updated";

function TrackerTable({
  rows,
  reminders,
  onOpen,
  onStage,
  initialStage,
  isArchived,
}: {
  rows: Row[];
  reminders: Map<string, Reminder[]>;
  onOpen: (id: string) => void;
  onStage: (id: string, s: TrackerStatus, o?: ResultOutcome | null) => void;
  initialStage: string | null;
  isArchived: (r: Row) => boolean;
}) {
  const now = useNow();
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "status", dir: 1 });
  const [stages, setStages] = useState<string[]>(() => {
    const requested = initialStage?.trim().toLowerCase();
    if (!requested) return [];
    const exists = rows.some((r) => (r.entry.status === "result" ? (r.entry.resultOutcome ?? "result") : r.entry.status) === requested);
    return exists ? [requested] : [];
  });
  const [archived, setArchived] = useState(false);
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        setCompact(window.localStorage.getItem(DENSITY_KEY) === "compact");
      } catch {
        // ignore
      }
    }, 0);
    return () => clearTimeout(t);
  }, []);

  const keyOf = (r: Row) => (r.entry.status === "result" ? (r.entry.resultOutcome ?? "result") : r.entry.status);
  const stageKeys = [...new Set(rows.map(keyOf))];
  const filtered = rows.filter((r) => (!stages.length || stages.includes(keyOf(r))) && (archived || !isArchived(r)));
  const deadlineOf = (r: Row) => (now ? nextDeadline(r.club.cycles, now) : null);
  const sorted = [...filtered].sort((a, b) => {
    const d = sort.dir;
    if (sort.key === "club") return a.club.name.localeCompare(b.club.name) * d;
    if (sort.key === "status") return (stageOrder(a.entry) - stageOrder(b.entry)) * d || a.club.name.localeCompare(b.club.name);
    if (sort.key === "deadline") return ((deadlineOf(a) ?? "9999").localeCompare(deadlineOf(b) ?? "9999")) * d;
    return b.entry.updatedAt.localeCompare(a.entry.updatedAt) * d;
  });

  const th = (key: SortKey, label: string, className?: string) => (
    <th scope="col" aria-sort={sort.key === key ? (sort.dir === 1 ? "ascending" : "descending") : "none"} className={cn("px-3 text-left", className)}>
      <button type="button" onClick={() => setSort((s) => ({ key, dir: s.key === key ? ((-s.dir) as 1 | -1) : 1 }))} className="eyebrow inline-flex items-center gap-1 text-ink-3 hover:text-ink">
        {label}
        {sort.key === key && (sort.dir === 1 ? <ArrowUp size={12} strokeWidth={2} aria-hidden="true" /> : <ArrowDown size={12} strokeWidth={2} aria-hidden="true" />)}
      </button>
    </th>
  );

  const stageMenu = (r: Row) => {
    if (r.entry.pipeline === "application") {
      return <span title="The club updates application stages" aria-label={`Stage: ${STAGE_LABELS[keyOf(r)]}. Updated by the club`}><StatusPill stage={keyOf(r)} /></span>;
    }
    const list = OPEN_STAGES;
    return (
      <Menu
        label="Change stage"
        align="start"
        items={[
          ...list.map((s) => ({ label: STAGE_LABELS[s], onSelect: () => onStage(r.entry.id, s) })),
        ]}
        trigger={(p) => (
          <button {...p} type="button" aria-label={`Stage: ${STAGE_LABELS[keyOf(r)]}. Change`} className="rounded-xs">
            <StatusPill stage={keyOf(r)} />
          </button>
        )}
      />
    );
  };

  const nextStepText = (r: Row) => {
    const n = nextAction(r.entry, r.club, now);
    return n.step ? `${n.step.label} · ${formatDate(n.step.at).split(",")[0]} ${formatTime(n.step.at)}` : "—";
  };

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {stageKeys.map((s) => (
          <Chip key={s} selected={stages.includes(s)} onClick={() => setStages((x) => (x.includes(s) ? x.filter((y) => y !== s) : [...x, s]))}>
            {STAGE_LABELS[s]}
          </Chip>
        ))}
        <label className="ml-auto flex items-center gap-2 text-[14px] text-ink-2">
          Show archived
          <Toggle label="Show archived" checked={archived} onChange={setArchived} />
        </label>
        <IconButton
          label={compact ? "Comfortable rows" : "Compact"}
          className="hidden md:inline-flex"
          onClick={() => {
            setCompact((c) => {
              try {
                window.localStorage.setItem(DENSITY_KEY, c ? "comfortable" : "compact");
              } catch {
                // ignore
              }
              return !c;
            });
          }}
        >
          {compact ? <Rows3 size={16} strokeWidth={1.75} /> : <Rows4 size={16} strokeWidth={1.75} />}
        </IconButton>
      </div>
      {rows.length === 0 ? (
        <div className="ledger">
          <EmptyState icon={KanbanSquare} title="Nothing tracked yet" line="Track clubs you're applying to and move them along as you hear back." actions={<ButtonLink href="/for-you" variant="primary">Find clubs</ButtonLink>} />
        </div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="ledger hidden overflow-hidden md:block">
            <table className="w-full border-collapse text-[14px]">
              <thead className="bg-surface-sunken">
                <tr className="h-10">
                  {th("club", "Club")}
                  {th("status", "Status")}
                  {th("deadline", "Deadline")}
                  <th scope="col" className="eyebrow px-3 text-left text-ink-3">
                    Next step
                  </th>
                  <th scope="col" className="eyebrow hidden px-3 text-left text-ink-3 lg:table-cell">
                    Reminder
                  </th>
                  {th("updated", "Updated", "hidden lg:table-cell")}
                  <th scope="col" className="w-10">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {sorted.map((r) => {
                  const dl = deadlineOf(r);
                  const rem = (reminders.get(r.entry.id) ?? []).filter((x) => !x.done).sort((a, b) => a.remindAt.localeCompare(b.remindAt))[0];
                  return (
                    <tr key={r.entry.id} className={cn("border-t border-rule hover:bg-surface-hover", compact ? "h-10" : "h-12")}>
                      <td className="px-3">
                        <button type="button" onClick={() => onOpen(r.entry.id)} className="flex items-center gap-2 text-left">
                          <ClubAvatar name={r.club.name} category={r.club.category} logoUrl={r.club.logoUrl} size={24} />
                          <span className="min-w-0">
                            <span className="block max-w-[260px] truncate font-bold text-ink">{r.club.name}</span>
                            <span className="meta block text-ink-3">{r.club.category}</span>
                          </span>
                        </button>
                      </td>
                      <td className="px-3">{stageMenu(r)}</td>
                      <td className="px-3">
                        {dl ? (
                          <span className="flex items-center gap-2">
                            <span className="meta text-ink-2">{formatDate(dl)}</span>
                            <CountdownChip date={dl} />
                          </span>
                        ) : (
                          <span className="meta text-ink-4">—</span>
                        )}
                      </td>
                      <td className="px-3 text-ink-2">{nextStepText(r)}</td>
                      <td className="hidden px-3 lg:table-cell">{rem ? <span className="meta text-ink-2">{formatDate(rem.remindAt)}</span> : <span className="meta text-ink-4">—</span>}</td>
                      <td className="meta hidden px-3 text-ink-3 lg:table-cell">{now ? relativeTime(r.entry.updatedAt, now) : ""}</td>
                      <td className="px-1">
                        <Menu
                          label={`${r.club.name} actions`}
                          items={[{ label: "Open", onSelect: () => onOpen(r.entry.id) }]}
                          trigger={(p) => (
                            <button {...p} type="button" aria-label={`More actions for ${r.club.name}`} className="inline-flex size-7 items-center justify-center rounded-sm text-ink-3 hover:bg-hover-tint">
                              ···
                            </button>
                          )}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {/* Mobile stacked cards */}
          <ul className="ledger md:hidden">
            {sorted.map((r) => {
              const dl = deadlineOf(r);
              return (
                <li key={r.entry.id} className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => onOpen(r.entry.id)} className="min-w-0 flex-1 truncate text-left text-[15px] font-bold text-ink">
                      {r.club.name}
                    </button>
                    {stageMenu(r)}
                  </div>
                  <div className="mt-1.5 flex items-center gap-2 text-[14px] text-ink-3">
                    {dl ? <CountdownChip date={dl} /> : <span className="meta text-ink-4">—</span>}
                    <span className="truncate">{nextStepText(r)}</span>
                  </div>
                </li>
              );
            })}
          </ul>
          {sorted.length === 0 && <p className="mt-3 text-[14px] text-ink-3">No entries in these stages.</p>}
        </>
      )}
    </div>
  );
}

export function TrackerSkeleton() {
  return (
    <div aria-busy="true">
      <Skeleton className="h-9 w-36" />
      <Skeleton className="mt-6 h-[72px] w-full" />
      <div className="mt-6 flex gap-3 overflow-hidden">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="min-w-[260px] flex-1">
            <Skeleton className="h-6 w-28" />
            <div className="mt-2 grid gap-2 rounded-md bg-surface-sunken p-2">
              <Skeleton className="h-[92px] w-full" />
              <Skeleton className="h-[92px] w-full" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

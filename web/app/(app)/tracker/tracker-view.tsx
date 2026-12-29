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
import { BellRing, KanbanSquare, Plus } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useOptimistic, useState, useTransition } from "react";
import { setStatus } from "@/app/(app)/actions/tracker";
import { ClubAvatar } from "@/components/quad/ClubBits";
import { PageHeader } from "@/components/quad/PageHeader";
import { TrackerCard } from "@/components/quad/TrackerCard";
import { useUserState } from "@/components/quad/UserState";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Bits";
import { ConfirmDialog, Dialog } from "@/components/ui/Dialog";
import { IconButton } from "@/components/ui/IconButton";
import { type MenuItem } from "@/components/ui/Menu";
import { STAGE_COLORS, STAGE_LABELS, StatusPill } from "@/components/ui/Status";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { useToast } from "@/components/ui/Toast";
import { useNow } from "@/components/ui/useNow";
import { cn } from "@/lib/cn";
import { formatDate, relativeTime } from "@/lib/dates";
import type { ClubSummary, Reminder, ResultOutcome, StatusHistory, TrackerEntry, TrackerStatus } from "@/lib/types";
import { EntryDrawer } from "./entry-drawer";

const APP_STAGES: TrackerStatus[] = ["interested", "applied", "coffee_chat", "interview", "result"];
const OUTCOMES: ResultOutcome[] = ["accepted", "waitlisted", "rejected", "withdrawn"];
const OUTCOME_ORDER: Record<string, number> = { accepted: 0, waitlisted: 1, rejected: 2, withdrawn: 3 };

export type Row = { entry: TrackerEntry; club: ClubSummary };
type Move = { entryId: string; status: TrackerStatus; outcome: ResultOutcome | null };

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
      className="tracker-depth-card rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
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
          "tracker-depth-lane flex min-h-[240px] flex-1 flex-col gap-2 rounded-md p-2 transition-colors",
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
  const user = useUserState();
  const now = useNow();
  const [, startTransition] = useTransition();
  const clubById = useMemo(() => new Map(clubs.map((c) => [c.id, c])), [clubs]);

  const [optimistic, applyMove] = useOptimistic(entries, (state: TrackerEntry[], m: Move) =>
    state.map((e) => (e.id === m.entryId ? { ...e, status: m.status, resultOutcome: m.outcome } : e)),
  );
  const rows: Row[] = optimistic.map((entry) => ({ entry, club: clubById.get(entry.clubId)! })).filter((r) => r.club);
  const rowByEntryId = new Map(rows.map((row) => [row.entry.id, row]));
  const [clearedUpdates, setClearedUpdates] = useState<string[]>([]);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("quad-cleared-application-updates") ?? "[]");
      if (Array.isArray(saved)) setClearedUpdates(saved.filter((id): id is string => typeof id === "string"));
    } catch { /* Storage may be unavailable. */ }
  }, []);
  const allUpdates = [...history].reverse().filter((item) => item.source === "club" || item.source === "application").filter((item) => rowByEntryId.has(item.entryId) && !clearedUpdates.includes(item.id));
  const latestUpdates = allUpdates.slice(0, 5);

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
  const [stopConfirm, setStopConfirm] = useState<Row | null>(null);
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
    const backwards = APP_STAGES.indexOf(status) < APP_STAGES.indexOf(row.entry.status) && !(status === "result");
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
    return [
      { label: "Open status", onSelect: () => openEntry(r.entry.id) },
      { type: "divider" },
      ...(r.entry.pipeline === "application" ? [{ label: "Open application portal", onSelect: () => router.push("/applications") }] : []),
      ...(r.entry.pipeline === "application" ? [{ type: "divider" as const }] : []),
      { label: "Open club page", onSelect: () => router.push(`/clubs/${r.club.slug}?from=Tracker`) },
      ...(!r.entry.applicationSubmitted ? [
        { type: "divider" as const },
        { label: "Stop tracking", danger: true, onSelect: () => setStopConfirm(r) },
      ] : []),
    ];
  };

  const card = (r: Row, lane: string) => (
    lane === "external" ? (
      <TrackerCard
        key={r.entry.id}
        entry={r.entry}
        club={r.club}
        reminders={remindersByEntry.get(r.entry.id)}
        href={entryHref(r.entry.id)}
        menuItems={menuFor(r)}
        onClick={(e) => {
          if ((e.target as HTMLElement).closest("a")) {
            e.preventDefault();
            openEntry(r.entry.id);
          }
        }}
      />
    ) :
    <DraggableCard key={r.entry.id} row={r} lane={lane}>
      {({ dragging }) => (
        <TrackerCard
          entry={r.entry}
          club={r.club}
          reminders={remindersByEntry.get(r.entry.id)}
          href={entryHref(r.entry.id)}
          dragging={dragging}
          menuItems={menuFor(r)}
          onDeadlineHint={undefined}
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

  const trackInto = () => router.push("/explore");

  // Summary strip
  const active = rows.filter((r) => r.entry.status !== "result" && r.entry.status !== "member");
  const applied = rows.filter((r) => r.entry.pipeline === "application" && ["applied", "coffee_chat", "interview", "result"].includes(r.entry.status) && r.entry.resultOutcome !== "withdrawn");
  const interviews = rows.filter((r) => r.entry.interviewAt && now && new Date(r.entry.interviewAt) > now);
  const pending = rows.filter((r) => r.entry.status === "interview");
  const selected = entryId ? rows.find((r) => r.entry.id === entryId) : undefined;

  if (loadError) return <ErrorState thing="your tracker" onRetry={() => router.refresh()} />;

  const appRows = rows.filter((r) => r.entry.pipeline === "application");
  const externalRows = rows.filter((r) => r.entry.pipeline === "open");
  const archivedCutoff = now ? now.getTime() - 30 * 86_400_000 : 0;
  const isArchived = (r: Row) => (r.entry.resultOutcome === "rejected" || r.entry.resultOutcome === "withdrawn") && new Date(r.entry.updatedAt).getTime() < archivedCutoff;
  return (
    <>
      <PageHeader
        title="Tracker"
        actions={
          <>
            <Button variant="primary" size="sm" onClick={() => trackInto()}>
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
      </div>

      {latestUpdates.length > 0 && (
        <section aria-label="Application updates" className="mb-6 rounded-md border border-blue-200 bg-blue-50/70 p-4 md:p-5">
          <div className="flex items-center gap-2"><BellRing size={17} className="text-blue-700" aria-hidden="true" /><h2 className="text-[15px] font-semibold text-ink">Application updates</h2>
            <button type="button" className="ml-auto text-[13px] font-medium text-ink-2 underline" onClick={() => {
              const next = [...new Set([...clearedUpdates, ...allUpdates.map((item) => item.id)])];
              setClearedUpdates(next);
              try { localStorage.setItem("quad-cleared-application-updates", JSON.stringify(next)); } catch { /* Storage may be unavailable. */ }
            }}>Clear updates</button>
          </div>
          <ul className="mt-3 grid gap-2">
            {latestUpdates.map((item) => {
              const row = rowByEntryId.get(item.entryId)!;
              const decision = item.outcome ? STAGE_LABELS[item.outcome] : STAGE_LABELS[item.toStatus];
              return <li key={item.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-blue-100 pt-2 text-[13px] text-ink-2"><span><strong>{row.club.name}</strong> · {item.source === "club" ? `The club updated your application to ${decision}.` : "Your submission was added to the tracker."}</span><span className="meta text-ink-3">{now ? relativeTime(item.changedAt, now) : formatDate(item.changedAt)}</span></li>;
            })}
          </ul>
        </section>
      )}

      <>
          {rows.length === 0 && (
            <div className="mb-4 rounded-md border border-rule bg-surface p-4 md:p-5">
              <EmptyState
                icon={KanbanSquare}
                title="Nothing tracked yet"
                line="Track clubs you're applying to and move them along as you hear back."
                actions={
                  <ButtonLink href="/explore" variant="primary">Find clubs</ButtonLink>
                }
              />
            </div>
          )}
          {appRows.length > 0 && <h2 className="mb-3 mt-7 text-[18px] font-semibold text-ink">Quad applications</h2>}
          {appRows.length > 0 && <DndContext sensors={sensors} onDragEnd={onDragEnd} accessibility={{ announcements }}>
            <div className="flex snap-x gap-3 overflow-x-auto pb-2">
              {APP_STAGES.map((s) => {
                let lane = appRows.filter((r) => r.entry.status === s || (s === "result" && (r.entry.status === "attended" || r.entry.status === "member")));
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
                    onAdd={() => trackInto()}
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
          </DndContext>}
          {externalRows.length > 0 && (
            <section aria-labelledby="external-tracking" className="mt-8">
              <div className="mb-3">
                <h2 id="external-tracking" className="text-[18px] font-semibold text-ink">Tracked outside Quad</h2>
                <p className="mt-1 text-[13px] text-ink-3">These clubs use their own application process. Open a card to update its status separately from Quad applications.</p>
              </div>
              <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {externalRows.map((r) => card(r, "external"))}
              </div>
            </section>
          )}
      </>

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
        open={Boolean(stopConfirm)}
        onClose={() => setStopConfirm(null)}
        title={stopConfirm ? `Stop tracking ${stopConfirm.club.name}?` : ""}
        confirmLabel="Stop tracking"
        danger
        onConfirm={() => {
          if (stopConfirm) user.untrack(stopConfirm.club);
          setStopConfirm(null);
        }}
      />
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

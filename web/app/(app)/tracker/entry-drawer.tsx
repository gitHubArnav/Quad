"use client";
import { Check, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createReminder, deleteReminder, toggleReminderDone } from "@/app/(app)/actions/reminders";
import { setKeyDate, untrackClub } from "@/app/(app)/actions/tracker";
import { ClubAvatar } from "@/components/quad/ClubBits";
import { NotesField } from "@/components/quad/NotesField";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog, Dialog } from "@/components/ui/Dialog";
import { Field, Input, Select } from "@/components/ui/Field";
import { IconButton } from "@/components/ui/IconButton";
import { STAGE_COLORS, STAGE_LABELS } from "@/components/ui/Status";
import { useToast } from "@/components/ui/Toast";
import { useNow } from "@/components/ui/useNow";
import { cn } from "@/lib/cn";
import { addDays, dayKey, formatDate, formatDeadline, formatShortDate, formatTime, fromZonedInputValue, parseDayKey, toZonedInputValue, zonedTimeToUtc } from "@/lib/dates";
import { nextDeadline } from "@/lib/recruitment";
import type { Reminder, ResultOutcome, StatusHistory, TrackerStatus } from "@/lib/types";
import type { Row } from "./tracker-view";

const APP_STAGES: TrackerStatus[] = ["interested", "applied", "coffee_chat", "interview", "result"];
const OPEN_STAGES: TrackerStatus[] = ["interested", "attended", "member"];

function DateTimeField({ label, value, onSave }: { label: string; value: string | null; onSave: (iso: string | null) => Promise<boolean> }) {
  const [v, setV] = useState(toZonedInputValue(value));
  const [saved, setSaved] = useState(false);
  const commit = async () => {
    const iso = v ? fromZonedInputValue(v) : null;
    if ((iso ?? null) === (value ? new Date(value).toISOString() : null)) return;
    const ok = await onSave(iso);
    if (ok) {
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    }
  };
  return (
    <Field label={label} hint={saved ? "Saved" : undefined}>
      {({ id }) => <Input id={id} type="datetime-local" value={v} onChange={(e) => setV(e.target.value)} onBlur={commit} />}
    </Field>
  );
}

export function EntryDrawer({
  row,
  history,
  reminders,
  channels,
  onClose,
  onStage,
}: {
  row: Row;
  history: StatusHistory[];
  reminders: Reminder[];
  channels: { google: boolean; email: boolean };
  onClose: () => void;
  onStage: (s: TrackerStatus, o?: ResultOutcome | null) => void;
}) {
  const { entry, club } = row;
  const router = useRouter();
  const toast = useToast();
  const now = useNow();
  const [, startTransition] = useTransition();
  const [confirmStop, setConfirmStop] = useState(false);
  const [custom, setCustom] = useState(false);
  const [customAt, setCustomAt] = useState("");
  const [customText, setCustomText] = useState("");
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const stages = entry.pipeline === "application" ? APP_STAGES : OPEN_STAGES;
  const currentIdx = stages.indexOf(entry.status);
  const deadline = now ? nextDeadline(club.cycles, now) : null;
  const deadlineCycle = club.cycles.find((c) => c.deadlineAt === deadline);
  const historyAt = (s: TrackerStatus) => [...history].reverse().find((h) => h.toStatus === s)?.changedAt;

  const addReminder = (text: string, remindAt: string, relative?: boolean) => {
    startTransition(async () => {
      const res = await createReminder({ entryId: entry.id, text, remindAt, relativeTo: relative ? "deadline" : null, offsetMinutes: relative ? -1440 : null });
      if (!res.ok) toast({ message: `Couldn't save the reminder for ${club.name}. Try again.`, tone: "error" });
      else toast({ message: "Reminder added" });
    });
  };

  const removeReminder = (r: Reminder) => {
    setHidden((h) => new Set([...h, r.id]));
    // Delayed commit so Undo works (Part 9.2).
    toast({
      message: "Reminder deleted",
      action: { label: "Undo", onClick: () => setHidden((h) => new Set([...h].filter((x) => x !== r.id))) },
      onExpire: () => {
        startTransition(async () => {
          const res = await deleteReminder(r.id);
          if (!res.ok) toast({ message: "Couldn't delete the reminder. Try again.", tone: "error" });
        });
      },
    });
  };

  const channelNote = ["In Quad", channels.google && "Google Calendar", channels.email && "Email"].filter(Boolean).join(" + ");
  const tomorrow9 = () => {
    const { year, month, day } = parseDayKey(addDays(dayKey(new Date()), 1));
    return zonedTimeToUtc(year, month, day, 9, 0).toISOString();
  };

  return (
    <>
      <Dialog
        open
        onClose={onClose}
        variant="drawer"
        title={
          <div className="flex min-w-0 items-center gap-2.5">
            <ClubAvatar name={club.name} category={club.category} logoUrl={club.logoUrl} size={32} />
            <Link href={`/clubs/${club.slug}?from=Tracker`} className="truncate text-[15px] font-bold text-ink hover:underline">
              {club.name}
            </Link>
          </div>
        }
        actions={
          <Button variant="danger-ghost" onClick={() => setConfirmStop(true)}>
            Stop tracking
          </Button>
        }
      >
        <div className="grid gap-8">
          <section aria-labelledby="d-status">
            <h3 id="d-status" className="h2 mb-3">
              Status
            </h3>
            <ol className="grid gap-1">
              {stages.map((s, i) => {
                const current = s === entry.status;
                const at = historyAt(s);
                return (
                  <li key={s}>
                    <button
                      type="button"
                      onClick={() => s !== "result" && onStage(s)}
                      disabled={s === "result"}
                      aria-current={current ? "step" : undefined}
                      className={cn(
                        "flex h-10 w-full items-center gap-3 rounded-sm px-2 text-left text-[14px] disabled:cursor-default",
                        current ? "bg-blue-50 font-bold text-ink" : "text-ink-2 hover:bg-hover-tint",
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className={cn("size-2.5 rounded-[999px] border", i <= currentIdx ? "border-transparent" : "border-rule-strong bg-surface")}
                        style={i <= currentIdx ? { backgroundColor: STAGE_COLORS[s === "result" ? (entry.resultOutcome ?? "accepted") : s] } : undefined}
                      />
                      <span className="flex-1">{STAGE_LABELS[s]}</span>
                      {at && <span className="meta font-normal text-ink-3">{formatShortDate(at)}</span>}
                    </button>
                    {s === "result" && (
                      <div className="ml-7 mt-1">
                        <label className="sr-only" htmlFor="result-select">
                          Result
                        </label>
                        <Select
                          id="result-select"
                          value={entry.resultOutcome ?? ""}
                          onChange={(e) => e.target.value && onStage("result", e.target.value as ResultOutcome)}
                          className="max-w-[220px]"
                        >
                          <option value="">Pick a result</option>
                          <option value="accepted">Accepted</option>
                          <option value="waitlisted">Waitlisted</option>
                          <option value="rejected">Rejected</option>
                          <option value="withdrawn">Withdrawn</option>
                        </Select>
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
          </section>

          <section aria-labelledby="d-dates">
            <h3 id="d-dates" className="h2 mb-3">
              Key dates
            </h3>
            <div className="mb-4 flex items-center justify-between gap-3 rounded-md border border-rule px-3 py-2.5">
              <div>
                <p className="label text-ink-3">Application deadline</p>
                <p className="meta mt-0.5 text-ink">{deadline ? formatDeadline(deadline) : "Not listed yet"}</p>
              </div>
              {deadline && deadlineCycle && (
                entry.pipeline === "application" && (
                  <span className="flex items-center gap-1 text-[13px] font-medium text-success-700">
                    <Check size={14} strokeWidth={2} aria-hidden="true" />
                    On your calendar
                  </span>
                )
              )}
            </div>
            {entry.pipeline === "application" && (
              <div className="grid gap-4">
                <DateTimeField
                  label="Coffee chat"
                  value={entry.coffeeChatAt}
                  onSave={async (iso) => {
                    const res = await setKeyDate({ entryId: entry.id, field: "coffee_chat_at", value: iso });
                    if (!res.ok) toast({ message: `Couldn't save ${club.name}. Try again.`, tone: "error" });
                    return res.ok;
                  }}
                />
                <DateTimeField
                  label="Interview"
                  value={entry.interviewAt}
                  onSave={async (iso) => {
                    const res = await setKeyDate({ entryId: entry.id, field: "interview_at", value: iso });
                    if (!res.ok) toast({ message: `Couldn't save ${club.name}. Try again.`, tone: "error" });
                    return res.ok;
                  }}
                />
              </div>
            )}
          </section>

          <section aria-labelledby="d-rem">
            <h3 id="d-rem" className="h2 mb-3">
              Reminders
            </h3>
            {reminders.filter((r) => !hidden.has(r.id)).length > 0 && (
              <ul className="ledger mb-3">
                {reminders
                  .filter((r) => !hidden.has(r.id))
                  .map((r) => (
                    <li key={r.id} className="flex items-center gap-3 px-3 py-2">
                      <input
                        type="checkbox"
                        aria-label={`Mark ${r.text} done`}
                        checked={r.done}
                        onChange={(e) => startTransition(async () => void (await toggleReminderDone(r.id, e.target.checked)))}
                        className="size-4 accent-[var(--blue-600)]"
                      />
                      <div className="min-w-0 flex-1">
                        <p className={cn("truncate text-[14px]", r.done ? "text-ink-4 line-through" : "text-ink")}>{r.text}</p>
                        <p className="meta text-ink-3">
                          {formatDate(r.remindAt)}, {formatTime(r.remindAt)} · {channelNote}
                        </p>
                      </div>
                      <IconButton label="Delete reminder" size="sm" onClick={() => removeReminder(r)}>
                        <X size={14} strokeWidth={1.75} />
                      </IconButton>
                    </li>
                  ))}
              </ul>
            )}
            <div className="flex flex-wrap gap-2">
              {deadline && (
                <Button size="sm" variant="secondary" onClick={() => addReminder(`${club.name} deadline tomorrow`, new Date(new Date(deadline).getTime() - 86_400_000).toISOString(), true)}>
                  1 day before deadline
                </Button>
              )}
              <Button size="sm" variant="secondary" onClick={() => addReminder(`Follow up on ${club.name}`, tomorrow9())}>
                Tomorrow 9 AM
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setCustom(true)}>
                Custom…
              </Button>
            </div>
          </section>

          <section aria-labelledby="d-notes">
            <h3 id="d-notes" className="sr-only">
              Notes
            </h3>
            <NotesField entryId={entry.id} initial={entry.notes} clubName={club.name} label="Notes" />
          </section>

          <section aria-labelledby="d-activity">
            <h3 id="d-activity" className="h2 mb-3">
              Activity
            </h3>
            {history.length === 0 ? (
              <p className="meta text-ink-3">No changes yet.</p>
            ) : (
              <ul className="grid gap-1.5">
                {history.map((h) => (
                  <li key={h.id} className="meta text-ink-3">
                    {h.fromStatus === null ? "Started tracking" : `Moved to ${STAGE_LABELS[h.toStatus === "result" ? (h.outcome ?? "result") : h.toStatus]}`} · {formatShortDate(h.changedAt)},{" "}
                    {formatTime(h.changedAt)}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </Dialog>

      <Dialog
        open={custom}
        onClose={() => setCustom(false)}
        title="Add reminder"
        actions={
          <>
            <Button variant="secondary" onClick={() => setCustom(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                const iso = fromZonedInputValue(customAt);
                if (!iso || !customText.trim()) return;
                addReminder(customText.trim(), iso);
                setCustom(false);
                setCustomAt("");
                setCustomText("");
              }}
            >
              Save reminder
            </Button>
          </>
        }
      >
        <div className="grid gap-4 pb-2">
          <Field label="Remind me">
            {({ id }) => <Input id={id} value={customText} maxLength={200} onChange={(e) => setCustomText(e.target.value)} placeholder="Send thank-you note" />}
          </Field>
          <Field label="When">{({ id }) => <Input id={id} type="datetime-local" value={customAt} onChange={(e) => setCustomAt(e.target.value)} />}</Field>
        </div>
      </Dialog>

      <ConfirmDialog
        open={confirmStop}
        onClose={() => setConfirmStop(false)}
        title={`Stop tracking ${club.name}?`}
        body="Notes and reminders for this club will be deleted."
        confirmLabel="Stop tracking"
        danger
        onConfirm={() => {
          setConfirmStop(false);
          startTransition(async () => {
            const res = await untrackClub(entry.id);
            if (!res.ok) toast({ message: `Couldn't update ${club.name}. Try again.`, tone: "error" });
            else {
              onClose();
              router.refresh();
            }
          });
        }}
      />
    </>
  );
}

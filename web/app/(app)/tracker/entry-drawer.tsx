"use client";
import { Check } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { setKeyDate, untrackClub } from "@/app/(app)/actions/tracker";
import { ClubAvatar } from "@/components/quad/ClubBits";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog, Dialog } from "@/components/ui/Dialog";
import { Field, Input, Select } from "@/components/ui/Field";
import { STAGE_COLORS, STAGE_LABELS } from "@/components/ui/Status";
import { useToast } from "@/components/ui/Toast";
import { useNow } from "@/components/ui/useNow";
import { cn } from "@/lib/cn";
import { formatDeadline, formatShortDate, fromZonedInputValue, toZonedInputValue } from "@/lib/dates";
import { nextDeadline } from "@/lib/recruitment";
import type { ResultOutcome, StatusHistory, TrackerStatus } from "@/lib/types";
import type { Row } from "./tracker-view";

const APP_STAGES: TrackerStatus[] = ["interested", "applied", "coffee_chat", "interview", "result"];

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
  onClose,
  onStage,
}: {
  row: Row;
  history: StatusHistory[];
  onClose: () => void;
  onStage: (s: TrackerStatus, o?: ResultOutcome | null) => void;
}) {
  const { entry, club } = row;
  const router = useRouter();
  const toast = useToast();
  const now = useNow();
  const [, startTransition] = useTransition();
  const [confirmStop, setConfirmStop] = useState(false);
  const stages = APP_STAGES;
  const clubDecidesStage = entry.pipeline === "application";
  const currentIdx = stages.indexOf(entry.status);
  const deadline = now ? nextDeadline(club.cycles, now) : null;
  const deadlineCycle = club.cycles.find((c) => c.deadlineAt === deadline);
  const historyAt = (s: TrackerStatus) => [...history].reverse().find((h) => h.toStatus === s)?.changedAt;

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
        actions={entry.applicationSubmitted ? undefined : (
          <Button variant="danger-ghost" onClick={() => setConfirmStop(true)}>
            Stop tracking
          </Button>
        )}
      >
        <div className="grid gap-8">
          <section aria-labelledby="d-status">
            <h3 id="d-status" className="h2 mb-3">
              Status
            </h3>
            {clubDecidesStage && <p className="mb-3 rounded-sm bg-blue-50 p-3 text-[13px] leading-5 text-blue-900">{entry.applicationSubmitted ? "This application has been submitted. Its stage is locked here and updates automatically when the club changes its decision." : "After you submit, the club updates your application stage. New decisions appear here automatically."}</p>}
            <ol className="grid gap-1">
              {stages.map((s, i) => {
                const current = s === entry.status;
                const at = historyAt(s);
                const rowContent = (
                  <>
                    <span
                      aria-hidden="true"
                      className={cn("size-2.5 rounded-[999px] border", i <= currentIdx ? "border-transparent" : "border-rule-strong bg-surface")}
                      style={i <= currentIdx ? { backgroundColor: STAGE_COLORS[s === "result" ? (entry.resultOutcome ?? "accepted") : s] } : undefined}
                    />
                    <span className="flex-1">{STAGE_LABELS[s]}</span>
                    {at && <span className="meta font-normal text-ink-3">{formatShortDate(at)}</span>}
                  </>
                );
                const rowClass = cn(
                  "flex h-10 w-full items-center gap-3 rounded-sm px-2 text-left text-[14px]",
                  current ? "bg-blue-50 font-bold text-ink" : "text-ink-2",
                  !clubDecidesStage && "hover:bg-hover-tint",
                );
                return (
                  <li key={s}>
                    {clubDecidesStage ? (
                      <div aria-current={current ? "step" : undefined} className={rowClass}>{rowContent}</div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => s !== "result" && onStage(s)}
                        disabled={s === "result"}
                        aria-current={current ? "step" : undefined}
                        className={cn(rowClass, s === "result" && "cursor-default")}
                      >
                        {rowContent}
                      </button>
                    )}
                    {s === "result" && (
                      <div className="ml-7 mt-1">
                        {clubDecidesStage ? (
                          <p className="max-w-[220px] rounded-sm border border-rule bg-surface-sunken px-3 py-2 text-[14px] text-ink-3">
                            {entry.resultOutcome ? ({ accepted: "Accepted", waitlisted: "Waitlisted", rejected: "Rejected", withdrawn: "Withdrawn" } as Record<string, string>)[entry.resultOutcome] : "Waiting for club update"}
                          </p>
                        ) : (
                          <>
                            <label className="sr-only" htmlFor="result-select">Result</label>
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
                          </>
                        )}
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

        </div>
      </Dialog>

      <ConfirmDialog
        open={confirmStop}
        onClose={() => setConfirmStop(false)}
        title={`Stop tracking ${club.name}?`}
        body="This club will be removed from your tracker."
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

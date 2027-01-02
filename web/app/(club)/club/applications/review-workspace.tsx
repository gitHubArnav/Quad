"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Check, Search, Star, X } from "lucide-react";
import { updateClubApplicationStages, saveClubApplicationReview } from "@/app/(app)/actions/applications";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { useToast } from "@/components/ui/Toast";

const STAGES = [
  ["applied", "Application received"],
  ["coffee_chat", "Invite to coffee chat"],
  ["interview", "Invite to interview"],
  ["accepted", "Accept"],
  ["waitlisted", "Waitlist"],
  ["rejected", "Decline"],
  ["withdrawn", "Withdrawn"],
] as const;
type Stage = (typeof STAGES)[number][0];
type Answer = { prompt: string; answer: string };
export type ReviewApplication = {
  id: string;
  clubId: string;
  clubName: string;
  name: string;
  email: string;
  submittedAt: string;
  stage: Stage;
  answers: Answer[];
  resumeUrl: string | null;
  resumeName: string | null;
  portfolioLinks: string[];
  tracks?: string[];
  rating: number | null;
  notes: string;
  reviewedAt: string | null;
  reviewCount: number;
  reviewerCount: number;
  lastChangedAt: string | null;
  lastChangedBy: string | null;
  duplicate: boolean;
};
export type ReviewClub = { id: string; name: string; applications: ReviewApplication[]; tracks?: string[]; applicationsLive: boolean };

const stageLabel = (value: string) => STAGES.find(([stage]) => stage === value)?.[1] ?? "Application received";
const emptyAction = { ok: true as const, data: { previous: [], changedCount: 0, emailFailedCount: 0, emailSentCount: 0 } };
const defaultTemplate = "Hi {{name}},\n\nYour {{club}} application status is now: {{stage}}.\n\n{{link}}\n\nBest,\n{{club}}";

export function ReviewWorkspace({ clubs, emailConfigured }: { clubs: ReviewClub[]; emailConfigured: boolean }) {
  const router = useRouter();
  const [selectedApplicant, setSelectedApplicant] = useState<ReviewApplication | null>(null);
  const [pendingChange, setPendingChange] = useState<{ ids: string[]; stage: Stage } | null>(null);
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const toast = useToast();

  const updateStages = async (changes: { id: string; reviewStatus: Stage }[], options: { sendEmail?: boolean; emailTemplate?: string; scheduleLink?: string } = {}) => {
    const form = new FormData();
    form.set("changes", JSON.stringify(changes));
    form.set("sendEmail", String(options.sendEmail ?? false));
    form.set("emailTemplate", options.emailTemplate ?? "");
    form.set("scheduleLink", options.scheduleLink ?? "");
    const result = await updateClubApplicationStages(emptyAction, form);
    if (!result.ok) {
      toast({ message: result.error, tone: "error" });
      return;
    }
    const message = result.data.emailFailedCount
      ? `Stage updated, but ${result.data.emailFailedCount} notification email${result.data.emailFailedCount === 1 ? "" : "s"} could not be sent.`
      : result.data.emailSentCount
        ? `Stage updated. ${result.data.emailSentCount} notification email${result.data.emailSentCount === 1 ? "" : "s"} sent.`
        : "Application stage updated.";
    toast({
      message,
      tone: result.data.emailFailedCount ? "error" : "success",
      action: result.data.changedCount ? {
        label: "Undo",
        onClick: () => { void updateStages(result.data.previous); },
      } : undefined,
    });
    setPendingChange(null);
    setRevision((current) => current + 1);
    router.refresh();
  };

  const requestStage = (ids: string[], stage: Stage) => setPendingChange({ ids, stage });

  return (
    <div className="mt-6 grid gap-5">
      {clubs.map((club) => (
        <ClubApplicationsCard key={`${club.id}-${revision}`} club={club} onOpen={setSelectedApplicant} onRequestStage={requestStage} />
      ))}
      {!clubs.length && <p className="rounded-md border border-rule bg-surface p-5 text-[14px] text-ink-3">No club applications are available yet.</p>}
      <StageConfirmation
        open={Boolean(pendingChange)}
        applications={pendingChange ? clubs.flatMap((club) => club.applications).filter((app) => pendingChange.ids.includes(app.id)) : []}
        stage={pendingChange?.stage ?? "applied"}
        emailConfigured={emailConfigured}
        busy={busy}
        onClose={() => setPendingChange(null)}
        onConfirm={async (options) => {
          if (!pendingChange || busy) return;
          setBusy(true);
          try {
            await updateStages(pendingChange.ids.map((id) => ({ id, reviewStatus: pendingChange.stage })), options);
          } finally {
            setBusy(false);
          }
        }}
      />
      <ApplicationDrawer key={selectedApplicant?.id ?? "no-application"} application={selectedApplicant} onClose={() => setSelectedApplicant(null)} />
    </div>
  );
}

function ClubApplicationsCard({ club, onOpen, onRequestStage }: { club: ReviewClub; onOpen: (application: ReviewApplication) => void; onRequestStage: (ids: string[], stage: Stage) => void }) {
  const [filter, setFilter] = useState("all");
  const [trackFilter, setTrackFilter] = useState("");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("newest");
  const [selection, setSelection] = useState<Set<string>>(new Set());
  const [rowStages, setRowStages] = useState<Record<string, Stage>>({});
  const [bulkStage, setBulkStage] = useState<Stage>("applied");
  const counts = useMemo(() => Object.fromEntries(STAGES.map(([stage]) => [stage, club.applications.filter((app) => app.stage === stage).length])), [club.applications]);
  const activeApplications = club.applications.filter((app) => app.stage !== "withdrawn");
  const withdrawnApplications = club.applications.filter((app) => app.stage === "withdrawn");
  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const list = activeApplications.filter((app) => (filter === "all" || app.stage === filter) && (!trackFilter || app.tracks?.includes(trackFilter)) && (!needle || `${app.name} ${app.email}`.toLowerCase().includes(needle)));
    return list.sort((a, b) => {
      if (sort === "oldest") return a.submittedAt.localeCompare(b.submittedAt);
      if (sort === "name") return a.name.localeCompare(b.name);
      if (sort === "stage") return stageLabel(a.stage).localeCompare(stageLabel(b.stage)) || b.submittedAt.localeCompare(a.submittedAt);
      return b.submittedAt.localeCompare(a.submittedAt);
    });
  }, [activeApplications, filter, query, sort, trackFilter]);
  const selectableVisible = visible.filter((app) => app.stage !== "withdrawn");
  const allChecked = selectableVisible.length > 0 && selectableVisible.every((app) => selection.has(app.id));
  const toggleOne = (id: string) => setSelection((current) => {
    const next = new Set(current);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });
  const toggleAll = () => setSelection((current) => {
    const next = new Set(current);
    if (allChecked) selectableVisible.forEach((app) => next.delete(app.id)); else selectableVisible.forEach((app) => next.add(app.id));
    return next;
  });

  return (
    <section className="rounded-md border border-rule bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div><h2 className="flex flex-wrap items-center gap-2 text-[18px] font-semibold text-ink">{club.name}{club.applicationsLive && <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800"><span className="size-1.5 rounded-full bg-emerald-600" aria-hidden="true" />Live</span>}</h2><p className="meta mt-1 text-ink-3">{activeApplications.length} active{submittedSuffix(club.applications.length)}{withdrawnApplications.length ? ` · ${withdrawnApplications.length} withdrawn` : ""}</p></div>
        <div className="flex flex-wrap gap-2">
          <a href={`/api/club-applications/export?clubId=${encodeURIComponent(club.id)}`} className="inline-flex h-9 items-center rounded-sm bg-blue-700 px-3.5 text-[14px] font-medium text-white">Download applicant sheet</a>
        </div>
      </div>
      <div className="mt-4 flex gap-2 overflow-x-auto pb-1" aria-label="Filter applicants by stage">
        <StagePill label="All active" count={activeApplications.length} selected={filter === "all"} onClick={() => { setFilter("all"); setSelection(new Set()); }} />
        {STAGES.filter(([stage]) => stage !== "withdrawn").map(([stage, label]) => <StagePill key={stage} label={label} count={Number(counts[stage])} selected={filter === stage} onClick={() => { setFilter(stage); setSelection(new Set()); }} />)}
      </div>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        {!!club.tracks?.length && <select aria-label="Filter by track" value={trackFilter} onChange={(event) => { setTrackFilter(event.target.value); setSelection(new Set()); }} className="h-10 rounded-sm border border-rule-strong bg-surface px-3 text-[14px]"><option value="">All tracks</option>{club.tracks.map((track) => <option key={track}>{track}</option>)}</select>}
        <label className="relative min-w-0 flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" aria-hidden="true" />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name or email" aria-label="Search applicants by name or email" className="h-10 w-full rounded-sm border border-rule-strong bg-surface px-3 pl-9 text-[14px] text-ink placeholder:text-ink-3" />
        </label>
        <label className="flex items-center gap-2 text-[13px] text-ink-3">
          <span>Sort</span>
          <select aria-label="Sort applicants" value={sort} onChange={(event) => setSort(event.target.value)} className="h-10 rounded-sm border border-rule-strong bg-surface px-3 text-[14px] text-ink">
            <option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="name">Name A–Z</option><option value="stage">Stage</option>
          </select>
        </label>
      </div>
      {visible.length ? (
        <>
          <div className="mt-4 border-t border-rule">
            <div className="flex items-center gap-3 border-b border-rule py-2 text-[12px] font-medium text-ink-3">
              <label className="flex items-center gap-2"><input type="checkbox" aria-label="Select all visible applicants" checked={allChecked} onChange={toggleAll} className="size-4 accent-blue-500" />Select all visible</label>
              <span>{selection.size ? `${selection.size} selected` : "Applicant and submitted date"}</span>
            </div>
            {visible.map((app) => {
              const withdrawn = app.stage === "withdrawn";
              const chosenStage = rowStages[app.id] ?? app.stage;
              return (
                <div key={app.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-rule py-3.5 last:border-b-0">
                  <input type="checkbox" aria-label={`Select ${app.name}`} checked={selection.has(app.id)} disabled={withdrawn} onChange={() => toggleOne(app.id)} className="size-4 shrink-0 accent-blue-500 disabled:opacity-35" />
                  <button type="button" className="min-w-[190px] flex-1 text-left" onClick={() => onOpen(app)}>
                    <span className="flex flex-wrap items-center gap-2 font-semibold text-ink">{app.name || "Applicant"}{app.duplicate && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">Possible duplicate</span>}</span>
                    <span className="meta mt-1 block truncate text-ink-3">{app.email || "Email unavailable"} · Submitted {new Date(app.submittedAt).toLocaleDateString()}</span>
                    {app.lastChangedAt && <span className="mt-1 block text-[11px] text-ink-3">Stage updated by {app.lastChangedBy || "club officer"} · {new Date(app.lastChangedAt).toLocaleString()}</span>}
                  </button>
                  {withdrawn ? <span className="rounded-full bg-surface-sunken px-3 py-1 text-[13px] font-semibold text-ink-3">Withdrawn</span> : (
                    <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
                      <select aria-label={`Stage for ${app.name}`} value={chosenStage} onChange={(event) => setRowStages((current) => ({ ...current, [app.id]: event.target.value as Stage }))} className="h-9 max-w-[190px] rounded-sm border border-rule-strong bg-surface px-2 text-[13px] text-ink">
                        {STAGES.filter(([stage]) => stage !== "withdrawn").map(([stage, label]) => <option key={stage} value={stage}>{label}</option>)}
                      </select>
                      <Button size="sm" variant="secondary" onClick={() => onRequestStage([app.id], chosenStage)}>Update stage</Button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          {selection.size > 0 && (
            <div className="sticky bottom-3 z-10 mt-3 flex flex-wrap items-center gap-2 rounded-md border border-rule-strong bg-ink px-3 py-3 text-white shadow-pop">
              <span className="mr-auto text-[13px] font-medium">{selection.size} selected</span>
              <select aria-label="Stage for selected applicants" value={bulkStage} onChange={(event) => setBulkStage(event.target.value as Stage)} className="h-9 max-w-[190px] rounded-sm border border-rule-strong bg-surface px-2 text-[13px] text-ink">
                {STAGES.filter(([stage]) => stage !== "withdrawn").map(([stage, label]) => <option key={stage} value={stage}>{label}</option>)}
              </select>
              <Button size="sm" variant="primary" onClick={() => onRequestStage([...selection], bulkStage)}>Review bulk update</Button>
              <button type="button" aria-label="Clear selection" onClick={() => setSelection(new Set())} className="rounded-sm p-2 text-white/75 hover:bg-white/10 hover:text-white"><X size={16} /></button>
            </div>
          )}
        </>
      ) : <p className="mt-4 border-t border-rule pt-4 text-[14px] text-ink-3">{activeApplications.length ? "No applicants match these filters." : "No active applications submitted yet."}</p>}
      {withdrawnApplications.length > 0 && <details className="mt-4 rounded-sm border border-rule bg-surface-sunken"><summary className="cursor-pointer px-4 py-3 text-[13px] font-semibold text-ink-2">Withdrawn applicants <span className="ml-1 font-normal tabular-nums text-ink-3">{withdrawnApplications.length}</span></summary><div className="border-t border-rule px-4">{withdrawnApplications.map((app) => <button key={app.id} type="button" onClick={() => onOpen(app)} className="flex min-h-14 w-full flex-wrap items-center justify-between gap-2 border-b border-rule py-3 text-left last:border-b-0"><span><span className="block font-semibold text-ink">{app.name || "Applicant"}</span><span className="meta mt-0.5 block text-ink-3">{app.email || "Email unavailable"} · Submitted {new Date(app.submittedAt).toLocaleDateString()}</span></span><span className="rounded-full bg-surface px-2.5 py-1 text-[12px] font-semibold text-ink-3">Withdrawn</span></button>)}</div></details>}
    </section>
  );
}

function submittedSuffix(total: number) { return total === 1 ? " submission" : " submissions"; }

function StagePill({ label, count, selected, onClick }: { label: string; count: number; selected: boolean; onClick: () => void }) {
  return <button type="button" aria-pressed={selected} onClick={onClick} className={`shrink-0 rounded-full border px-3 py-1.5 text-[12px] font-medium ${selected ? "border-blue-500 bg-blue-100 text-blue-900 dark:border-blue-400 dark:bg-blue-500/15 dark:text-blue-100" : "border-rule text-ink-3 hover:border-ink-3 hover:text-ink"}`}>{label} <span className="ml-1 tabular-nums opacity-75">{count}</span></button>;
}

function StageConfirmation({ open, applications, stage, emailConfigured, busy, onClose, onConfirm }: {
  open: boolean; applications: ReviewApplication[]; stage: Stage; emailConfigured: boolean; busy: boolean; onClose: () => void;
  onConfirm: (options: { sendEmail: boolean; emailTemplate: string; scheduleLink: string }) => void;
}) {
  const [sendEmail, setSendEmail] = useState(false);
  const [emailTemplate, setEmailTemplate] = useState(defaultTemplate);
  const [scheduleLink, setScheduleLink] = useState("");
  const sample = applications[0];
  const preview = (emailTemplate || defaultTemplate).replaceAll("{{name}}", sample?.name || "Applicant").replaceAll("{{club}}", sample?.clubName || "Club").replaceAll("{{stage}}", stageLabel(stage)).replaceAll("{{link}}", scheduleLink ? `Choose a time: ${scheduleLink}` : "");
  return (
    <Dialog open={open} onClose={onClose} title={`Update ${applications.length === 1 ? "application" : `${applications.length} applications`}`} wide>
      <div className="space-y-4 pb-3">
        <p className="text-[14px] text-ink-2">Set stage to <strong>{stageLabel(stage)}</strong>. Applicants&apos; trackers update automatically.</p>
        {(stage === "coffee_chat" || stage === "interview") && (
          <label className="block text-[13px] text-ink-2">Scheduling link (optional)
            <input value={scheduleLink} onChange={(event) => setScheduleLink(event.target.value)} type="url" placeholder="https://calendly.com/…" className="mt-1.5 h-10 w-full rounded-sm border border-rule-strong bg-surface px-3 text-[14px] text-ink" />
          </label>
        )}
        <label className="flex items-center gap-2 text-[14px] text-ink-2">
          <input type="checkbox" checked={sendEmail} disabled={!emailConfigured} onChange={(event) => setSendEmail(event.target.checked)} className="size-4 accent-blue-500" />
          Send email notification
        </label>
        {!emailConfigured && <p className="text-[12px] text-ink-3">Email notifications are not configured on this server.</p>}
        {sendEmail && <>
          <label className="block text-[13px] text-ink-2">Editable email message
            <textarea value={emailTemplate} onChange={(event) => setEmailTemplate(event.target.value)} className="mt-1.5 min-h-32 w-full rounded-sm border border-rule-strong bg-surface px-3 py-2 text-[13px] leading-5 text-ink" />
          </label>
          <div className="rounded-sm border border-rule bg-surface-sunken p-3">
            <p className="label text-ink-3">PREVIEW · {sample?.email || "Applicant"}{applications.length > 1 ? ` (+${applications.length - 1} more)` : ""}</p>
            <pre className="mt-2 whitespace-pre-wrap break-words font-ui text-[13px] leading-5 text-ink-2">{preview}</pre>
          </div>
        </>}
      </div>
      <div className="flex flex-wrap justify-end gap-2 border-t border-rule px-6 pb-6 pt-4">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button variant="primary" loading={busy} onClick={() => onConfirm({ sendEmail, emailTemplate, scheduleLink })}>Confirm stage update</Button>
      </div>
    </Dialog>
  );
}

function ApplicationDrawer({ application, onClose }: { application: ReviewApplication | null; onClose: () => void }) {
  const toast = useToast();
  const [notes, setNotes] = useState(application?.notes ?? "");
  const [rating, setRating] = useState<number | null>(application?.rating ?? null);
  const [reviewed, setReviewed] = useState(Boolean(application?.reviewedAt));
  const [saving, setSaving] = useState(false);

  const save = async (markReviewed = reviewed) => {
    if (!application || saving) return;
    setSaving(true);
    const form = new FormData();
    form.set("applicationId", application.id);
    form.set("notes", notes);
    form.set("rating", rating === null ? "" : String(rating));
    form.set("reviewed", String(markReviewed));
    const result = await saveClubApplicationReview(form);
    setSaving(false);
    if (!result.ok) toast({ message: result.error, tone: "error" });
    else {
      setReviewed(markReviewed);
      toast({ message: markReviewed ? "Review saved and marked complete." : "Private officer notes saved.", tone: "success" });
    }
  };
  const urls = application?.portfolioLinks ?? [];
  return (
    <Dialog open={Boolean(application)} onClose={onClose} title={application && <div className="truncate"><span className="block text-[12px] font-medium text-ink-3">{application.clubName}</span><span className="block truncate text-[18px] font-semibold text-ink">{application.name || "Applicant"}</span></div>} variant="drawer" className="bg-surface">
      {application && <div className="space-y-6 pb-6">
        <div><p className="text-[14px] text-ink-2">{application.email}</p><p className="meta mt-1 text-ink-3">Submitted {new Date(application.submittedAt).toLocaleString()} · {stageLabel(application.stage)}</p>
          {!!application.tracks?.length && <p className="meta mt-1 text-ink-3">Tracks · {application.tracks.join(", ")}</p>}
          {application.stage !== "withdrawn" && <Link href={`/club/scheduling?clubId=${encodeURIComponent(application.clubId)}&applicationId=${encodeURIComponent(application.id)}`} className="mt-2 inline-block text-[14px] font-medium text-blue-700 hover:underline">Schedule coffee chat or interview</Link>}
        </div>
        <div className="rounded-sm border border-rule bg-surface-sunken p-3">
          <p className="label text-ink-3">REVIEW PROGRESS</p>
          <p className="mt-1 text-[14px] font-semibold text-ink">{application.reviewCount}/{application.reviewerCount} officers reviewed</p>
        </div>
        <section><h3 className="h3">Application responses</h3>
          {application.answers.length ? <div className="mt-3 space-y-4">{application.answers.map((answer, index) => <div key={`${answer.prompt}-${index}`} className="border-t border-rule pt-3"><h4 className="text-[13px] font-semibold text-ink">{answer.prompt}</h4><p className="mt-1 whitespace-pre-wrap text-[14px] leading-6 text-ink-2">{answer.answer}</p></div>)}</div> : <p className="mt-2 text-[13px] text-ink-3">No written responses.</p>}
        </section>
        <section><h3 className="h3">Resume</h3>{application.resumeUrl ? <><a href={application.resumeUrl} target="_blank" rel="noreferrer" className="mt-2 inline-flex text-[13px] text-blue-400 underline">Open {application.resumeName || "resume PDF"}</a><iframe title={`${application.name} resume preview`} src={application.resumeUrl} className="mt-3 h-[420px] w-full rounded-sm border border-rule bg-white" /></> : <p className="mt-2 text-[13px] text-ink-3">No resume attached.</p>}</section>
        <section><h3 className="h3">Portfolio links</h3>{urls.length ? <ul className="mt-2 space-y-2">{urls.map((url) => <li key={url}><a href={url} target="_blank" rel="noreferrer" className="break-all text-[13px] text-blue-400 underline">{url}</a></li>)}</ul> : <p className="mt-2 text-[13px] text-ink-3">No portfolio links found in application responses.</p>}</section>
        <section className="border-t border-rule pt-5"><h3 className="h3">Internal Officer Notes</h3><p className="meta mt-1 text-ink-3">Only assigned club officers can see these notes.</p>
          <textarea value={notes} maxLength={5000} onChange={(event) => setNotes(event.target.value)} placeholder="Add private notes for your review team…" className="mt-3 min-h-28 w-full rounded-sm border border-rule-strong bg-surface px-3 py-2 text-[14px] leading-5 text-ink" />
          <div className="mt-3"><p className="text-[13px] font-medium text-ink-2">Rubric rating</p><div className="mt-1 flex items-center gap-1" role="radiogroup" aria-label="Rubric rating from 1 to 5">{[1, 2, 3, 4, 5].map((score) => <button key={score} type="button" aria-label={`${score} out of 5`} aria-pressed={rating === score} onClick={() => setRating(rating === score ? null : score)} className={`rounded-sm p-1 ${rating !== null && score <= rating ? "text-amber-400" : "text-ink-3"}`}><Star size={19} fill={rating !== null && score <= rating ? "currentColor" : "none"} /></button>)}</div></div>
          <div className="mt-4 flex flex-wrap items-center gap-3"><Button variant="secondary" size="sm" loading={saving} onClick={() => void save(false)}>Save private review</Button><Button variant="primary" size="sm" loading={saving} onClick={() => void save(true)}>{reviewed ? "Update reviewed status" : "Mark as reviewed"}</Button>{reviewed && <span className="flex items-center gap-1 text-[12px] text-emerald-400"><Check size={14} />Reviewed</span>}</div>
        </section>
      </div>}
    </Dialog>
  );
}

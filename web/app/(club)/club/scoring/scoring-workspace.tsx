"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowDownToLine, ArrowUpRight, Check, Minus, Scale } from "lucide-react";
import { recordEloMatchup } from "@/app/(app)/actions/scoring";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";

export type ScoringClub = { id: string; name: string };
export type ScoringApplicant = { id: string; name: string; email: string; year: string | null; majors: string[]; submittedAt: string; stage: string; answers: { prompt: string; answer: string; maxWords: number | null; order: number }[]; resumeUrl: string | null; resumeName: string | null; rating: number; comparisons: number; rubricAverage: number | null; rubricCount: number };
type Pair = { left: ScoringApplicant; right: ScoringApplicant };
type Outcome = "left" | "right" | "tie";

function pairKey(a: string, b: string) { return [a, b].sort().join("|"); }
function nextPair(applicants: ScoringApplicant[], seen: [string, string][]): Pair | null {
  if (applicants.length < 2) return null;
  const played = new Set(seen.map(([a, b]) => pairKey(a, b)));
  const pairs: { left: ScoringApplicant; right: ScoringApplicant; workload: number; gap: number }[] = [];
  for (let i = 0; i < applicants.length; i++) for (let j = i + 1; j < applicants.length; j++) {
    const left = applicants[i]; const right = applicants[j];
    if (played.has(pairKey(left.id, right.id))) continue;
    pairs.push({ left, right, workload: left.comparisons + right.comparisons, gap: Math.abs(left.rating - right.rating) });
  }
  pairs.sort((a, b) => a.workload - b.workload || a.gap - b.gap || a.left.name.localeCompare(b.left.name) || a.right.name.localeCompare(b.right.name));
  return pairs[0] ?? null;
}

function quoteCsv(value: string | number) { return `"${String(value).replaceAll('"', '""')}"`; }
function wordCount(value: string) { return value.trim() ? value.trim().split(/\s+/).length : 0; }
function stageLabel(value: string) { return ({ applied: "Application received", coffee_chat: "Coffee chat", interview: "Interview", accepted: "Accepted", waitlisted: "Waitlisted", rejected: "Declined", withdrawn: "Withdrawn" } as Record<string, string>)[value] ?? value.replaceAll("_", " "); }

export function ScoringWorkspace({ clubs, selectedClubId, applicants, seenPairs, setupError }: { clubs: ScoringClub[]; selectedClubId: string; applicants: ScoringApplicant[]; seenPairs: [string, string][]; setupError: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [localPairs, setLocalPairs] = useState<Record<string, [string, string][]>>({});
  const selectedClub = clubs.find((club) => club.id === selectedClubId);
  const reviewedPairs = useMemo(() => [...seenPairs, ...(localPairs[selectedClubId] ?? [])], [seenPairs, localPairs, selectedClubId]);
  const pair = useMemo(() => nextPair(applicants, reviewedPairs), [applicants, reviewedPairs]);
  const applicantSet = new Set(applicants.map((a) => a.id));
  const completedPairs = new Set(reviewedPairs.filter(([a, b]) => a !== b && applicantSet.has(a) && applicantSet.has(b)).map(([a, b]) => pairKey(a, b))).size;
  const totalPossiblePairs = applicants.length * (applicants.length - 1) / 2;
  const ranked = useMemo(() => [...applicants].sort((a, b) => b.rating - a.rating || b.comparisons - a.comparisons || a.name.localeCompare(b.name)), [applicants]);
  const totalMatchups = Math.floor(applicants.reduce((sum, applicant) => sum + applicant.comparisons, 0) / 2);
  const lessReviewed = applicants.filter((applicant) => applicant.comparisons < 12).length;
  const changeClub = (clubId: string) => router.push(`/club/scoring?clubId=${encodeURIComponent(clubId)}`);

  async function vote(outcome: Outcome) {
    if (!pair || busy) return;
    setBusy(true);
    const result = await recordEloMatchup({ clubId: selectedClubId, leftApplicationId: pair.left.id, rightApplicationId: pair.right.id, outcome });
    setBusy(false);
    if (!result.ok) { toast({ message: result.error, tone: "error" }); return; }
    setLocalPairs((current) => ({ ...current, [selectedClubId]: [...(current[selectedClubId] ?? []), [pair.left.id, pair.right.id]] }));
    toast({ message: `Comparison saved · K-factor ${result.data.kFactor}`, tone: "success" });
    router.refresh();
  }

  function downloadSheet() {
    const rows = [["Rank", "Applicant", "Email", "Year", "Majors", "Elo rating", "Pairwise comparisons", "Rubric average", "Rubric reviews", "Application stage", "Submitted"], ...ranked.map((applicant, index) => [index + 1, applicant.name, applicant.email, applicant.year ?? "", applicant.majors.join("; "), applicant.rating, applicant.comparisons, applicant.rubricAverage ?? "", applicant.rubricCount, stageLabel(applicant.stage), new Date(applicant.submittedAt).toISOString()])];
    const csv = rows.map((row) => row.map(quoteCsv).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = `${(selectedClub?.name ?? "club").toLowerCase().replace(/[^a-z0-9]+/g, "-")}-elo-rankings.csv`; anchor.click(); URL.revokeObjectURL(url);
  }

  return <main className="mx-auto max-w-[1380px] px-4 py-8 md:px-8"><div className="flex flex-wrap items-end justify-between gap-4"><div><p className="eyebrow">CLUB PORTAL</p><h1 className="h1 mt-2">Scoring</h1><p className="mt-2 max-w-2xl text-[14px] leading-6 text-ink-3">Compare applications directly, combine officer judgment with rubric reviews, and let each matchup refine the shared ranking.</p></div>{clubs.length > 1 && <label className="grid gap-1 text-[12px] font-medium text-ink-3">Club<select value={selectedClubId} onChange={(event) => changeClub(event.target.value)} className="h-10 min-w-56 rounded-sm border border-rule-strong bg-surface px-3 text-[14px] text-ink">{clubs.map((club) => <option key={club.id} value={club.id}>{club.name}</option>)}</select></label>}</div>
    <section className="mt-6 grid gap-3 sm:grid-cols-3" aria-label="Scoring summary"><Stat label="Eligible applicants" value={String(applicants.length)} detail="Submitted applications, excluding withdrawals" /><Stat label="Pairwise comparisons" value={String(totalMatchups)} detail="Saved comparisons across the officer team" /><Stat label="Still stabilizing" value={String(lessReviewed)} detail="Applicants with fewer than 12 comparisons" /></section>
    {setupError && <div role="status" className="mt-5 rounded-md border border-amber-300 bg-amber-50 p-4 text-[14px] leading-6 text-amber-950"><strong>Scoring setup is still needed.</strong> Apply the included scoring update before recording comparisons. Applicant list and existing review tools are still available on the Applications page.</div>}
    <div className="mt-7 grid items-start gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(360px,0.9fr)]">
      <section className="rounded-md border border-rule bg-surface p-4 sm:p-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="eyebrow">PAIRWISE ELO · {totalMatchups} TEAM COMPARISONS</p><h2 className="h2 mt-1">Which application is stronger?</h2></div><span className="rounded-full bg-surface-sunken px-3 py-1 text-[12px] font-medium text-ink-3">1200 start · K 32 for first 12 comparisons, then 16</span></div>
        {setupError ? <p className="mt-5 rounded-sm bg-surface-sunken p-4 text-[14px] text-ink-3">Pairwise comparisons will be ready after the scoring setup is applied.</p> : applicants.length < 2 ? <p className="mt-5 rounded-sm bg-surface-sunken p-4 text-[14px] text-ink-3">At least two active submitted applications are needed to start comparing.</p> : !pair ? <p role="status" className="mt-5 rounded-sm bg-surface-sunken p-4 text-[14px] text-ink-3">You’ve reviewed every available pair. New pairs will appear when more applications arrive.</p> : <><p className="meta mt-3 text-ink-3">Your pairs reviewed: {completedPairs} / {totalPossiblePairs}</p><div className="mt-5 grid gap-3 md:grid-cols-2"><ApplicantSide applicant={pair.left} side="A" /><ApplicantSide applicant={pair.right} side="B" /></div><p className="mt-4 text-center text-[12px] text-ink-3">Choose the application that best fits your club’s criteria. A tie keeps both ratings balanced. The next pair updates after your choice.</p><div className="mt-4 flex flex-wrap justify-center gap-2"><Button variant="primary" disabled={busy} loading={busy} icon={<Check size={15} aria-hidden="true" />} onClick={() => void vote("left")}>{pair.left.name} is stronger</Button><Button variant="secondary" disabled={busy} icon={<Minus size={15} aria-hidden="true" />} onClick={() => void vote("tie")}>Tie</Button><Button variant="primary" disabled={busy} icon={<Check size={15} aria-hidden="true" />} onClick={() => void vote("right")}>{pair.right.name} is stronger</Button></div></>}
      </section>
      <section className="overflow-hidden rounded-md border border-rule bg-surface"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule p-4 sm:p-5"><div><p className="eyebrow">CURRENT ORDER</p><h2 className="h2 mt-1">Elo rankings</h2></div><Button size="sm" variant="secondary" icon={<ArrowDownToLine size={15} aria-hidden="true" />} disabled={!ranked.length} onClick={downloadSheet}>Download score sheet</Button></div>{ranked.length ? <div className="max-h-[650px] overflow-auto"><table className="w-full min-w-[560px] text-left text-[13px]"><thead className="sticky top-0 bg-surface-sunken text-[11px] uppercase tracking-wide text-ink-3"><tr><th className="px-3 py-2.5">Rank</th><th className="px-3 py-2.5">Applicant</th><th className="px-3 py-2.5 text-right">Elo</th><th className="px-3 py-2.5 text-right">Rubric</th><th className="px-3 py-2.5 text-right">Pairs</th></tr></thead><tbody>{ranked.map((applicant, index) => <tr key={applicant.id} className="border-t border-rule"><td className="px-3 py-3 font-semibold text-ink-3">{index + 1}</td><td className="px-3 py-3"><span className="block font-semibold text-ink">{applicant.name}</span><span className="meta block text-ink-3">{applicant.email}</span></td><td className="px-3 py-3 text-right font-bold tabular-nums text-ink">{applicant.rating}</td><td className="px-3 py-3 text-right tabular-nums text-ink-3">{applicant.rubricAverage === null ? "—" : `${applicant.rubricAverage} / 5`}<span className="block text-[11px]">{applicant.rubricCount} review{applicant.rubricCount === 1 ? "" : "s"}</span></td><td className="px-3 py-3 text-right tabular-nums text-ink-3">{applicant.comparisons}</td></tr>)}</tbody></table></div> : <p className="p-5 text-[14px] text-ink-3">No submitted applications to rank yet.</p>}<p className="border-t border-rule px-4 py-3 text-[12px] leading-5 text-ink-3">Elo reflects head-to-head choices. Rubric averages remain visible beside it so officers can consider both signals.</p></section>
    </div>
  </main>;
}

function Stat({ label, value, detail }: { label: string; value: string; detail: string }) { return <article className="rounded-md border border-rule bg-surface p-4"><p className="eyebrow">{label}</p><p className="mt-2 text-[28px] font-bold leading-none text-ink">{value}</p><p className="meta mt-2 text-ink-3">{detail}</p></article>; }

function ApplicantSide({ applicant, side }: { applicant: ScoringApplicant; side: "A" | "B" }) {
  const submitted = new Date(applicant.submittedAt);
  const yearLabel = ({ first: "First year", second: "Second year", third: "Third year", fourth_plus: "Fourth year+", transfer: "Transfer", graduate: "Graduate" } as Record<string, string>)[applicant.year ?? ""] ?? applicant.year;
  return <article className="min-w-0 overflow-hidden rounded-sm border border-rule"><div className="flex flex-wrap items-start justify-between gap-3 bg-surface-sunken p-3 sm:p-4"><div className="min-w-0"><p className="eyebrow">APPLICANT {side}</p><h3 className="mt-1 break-words text-[17px] font-semibold text-ink">{applicant.name}</h3><p className="meta mt-1 break-all text-ink-3">{applicant.email}</p><p className="mt-2 text-[12px] text-ink-3">{[yearLabel, applicant.majors.length ? applicant.majors.join(" · ") : null, stageLabel(applicant.stage), Number.isNaN(submitted.valueOf()) ? null : `Submitted ${submitted.toLocaleDateString()}`].filter(Boolean).join(" · ")}</p></div><div className="flex shrink-0 flex-wrap gap-1.5"><span className="rounded-full bg-surface px-2.5 py-1 text-[12px] font-bold text-ink">{applicant.rating} Elo</span><span className="rounded-full bg-surface px-2.5 py-1 text-[12px] font-medium text-ink-3">{applicant.comparisons} pair{applicant.comparisons === 1 ? "" : "s"}</span></div></div><div className="max-h-[560px] space-y-3 overflow-y-auto p-3 sm:p-4">{applicant.rubricAverage !== null && <div className="flex items-center gap-2 rounded-sm border border-rule bg-surface-sunken px-3 py-2 text-[12px] text-ink-2"><Scale size={14} aria-hidden="true" /><span>Officer rubric <strong>{applicant.rubricAverage}/5</strong> · {applicant.rubricCount} review{applicant.rubricCount === 1 ? "" : "s"}</span></div>}{applicant.resumeUrl && <details className="rounded-sm border border-rule"><summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-3 text-[13px] font-semibold text-ink marker:hidden"><span className="truncate">Resume · {applicant.resumeName || "View document"}</span><span className="flex shrink-0 items-center gap-3 text-blue-700"><a href={applicant.resumeUrl} download onClick={(event) => event.stopPropagation()} className="inline-flex items-center gap-1.5" aria-label={`Download ${applicant.name}'s resume`}><ArrowDownToLine size={14} aria-hidden="true" />Download</a><ArrowUpRight size={14} aria-hidden="true" /></span></summary><div className="border-t border-rule bg-surface-sunken p-2"><iframe title={`${applicant.name} resume preview`} src={applicant.resumeUrl} className="h-[360px] w-full rounded-sm border border-rule bg-white sm:h-[430px]" /><a href={applicant.resumeUrl} target="_blank" rel="noreferrer" className="mt-2 inline-flex min-h-9 items-center gap-2 px-2 text-[12px] font-semibold text-blue-700">Open resume in new tab <ArrowUpRight size={13} aria-hidden="true" /></a></div></details>}{applicant.answers.length ? applicant.answers.map((answer, index) => { const words = wordCount(answer.answer); const overLimit = answer.maxWords !== null && words > answer.maxWords; return <section key={`${answer.prompt}-${index}`} className="rounded-sm border border-rule p-3"><div className="flex flex-wrap items-start justify-between gap-2"><h4 className="min-w-0 flex-1 text-[12px] font-semibold leading-5 text-ink-3">{answer.prompt}</h4><span className={`shrink-0 text-[11px] tabular-nums ${overLimit ? "font-semibold text-red-700" : "text-ink-4"}`}>{words}{answer.maxWords !== null ? `/${answer.maxWords}` : " words"}</span></div><p className="mt-1 whitespace-pre-wrap break-words text-[13px] leading-5 text-ink-2">{answer.answer || "No response"}</p></section>; }) : <p className="text-[13px] text-ink-3">No application responses found.</p>}</div></article>;
}

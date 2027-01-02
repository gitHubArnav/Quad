import Link from "next/link";
import { redirect } from "next/navigation";
import { BarChart3, ClipboardList, FileQuestion, Users } from "lucide-react";
import { getClubPortalSession } from "@/lib/data/club-portal";
import { PageContainer, PageHeader } from "@/components/quad/PageHeader";
import { ApplicationWindowControl } from "@/components/club/ApplicationWindowControl";
import { getRecruitmentStatus } from "@/lib/recruitment";
import type { CycleSummary } from "@/lib/types";

type Row = Record<string, unknown>;
const stages = [
  ["applied", "Application received", "bg-slate-400"],
  ["coffee_chat", "Coffee chat", "bg-indigo-500"],
  ["interview", "Interview", "bg-amber-500"],
  ["accepted", "Accepted", "bg-emerald-500"],
  ["waitlisted", "Waitlisted", "bg-sky-500"],
  ["rejected", "Declined", "bg-rose-500"],
  ["withdrawn", "Withdrawn", "bg-gray-300"],
] as const;

export default async function ClubDashboardPage() {
  const portal = await getClubPortalSession();
  if (!portal) redirect("/club-login?next=%2Fclub");
  const { supabase, clubIds: ids } = portal;
  if (!ids.length) return <PageContainer><PageHeader title="Dashboard" /><p className="rounded-md border border-rule bg-surface p-5 text-[14px] text-ink-3">No club has been assigned to this account yet. Ask a Quad admin to invite you.</p></PageContainer>;
  const [{ data: clubs }, { data: apps }, { data: prompts }] = await Promise.all([
    supabase.from("clubs").select("id, name, applications_open_override").in("id", ids).order("name"),
    supabase.from("club_applications").select("id, club_id, review_status, status, created_at").in("club_id", ids).eq("status", "submitted"),
    supabase.from("club_application_prompts").select("id, club_id").in("club_id", ids),
  ]);
  const appIds = (apps ?? []).map((app) => String(app.id));
  const [{ data: reviews }, { data: cycles }] = await Promise.all([
    appIds.length ? supabase.from("club_application_reviews").select("application_id, rating, reviewed_at").in("application_id", appIds) : Promise.resolve({ data: [] }),
    supabase.from("recruitment_cycles").select("id, club_id, term, year, opens_at, deadline_at, decisions_at").in("club_id", ids).order("year", { ascending: false }).order("opens_at", { ascending: false }),
  ]);
  const cycleByClub = new Map<string, Row>();
  for (const cycle of cycles ?? []) if (!cycleByClub.has(String(cycle.club_id))) cycleByClub.set(String(cycle.club_id), cycle as Row);
  const applicationRows = ((apps ?? []) as Row[]).filter((app) => {
    const opensAt = cycleByClub.get(String(app.club_id))?.opens_at;
    return !opensAt || Date.parse(String(app.created_at)) >= Date.parse(String(opensAt));
  });
  const reviewRows = (reviews ?? []) as Row[];
  const total = applicationRows.length;
  const inReview = applicationRows.filter((app) => ["applied", "coffee_chat", "interview"].includes(String(app.review_status ?? "applied"))).length;
  const decisions = applicationRows.filter((app) => ["accepted", "waitlisted", "rejected"].includes(String(app.review_status))).length;
  const rated = reviewRows.filter((review) => review.rating !== null && review.rating !== undefined).map((review) => Number(review.rating));
  const average = rated.length ? (rated.reduce((sum, value) => sum + value, 0) / rated.length).toFixed(1) : "—";
  const questionCounts = new Map<string, number>();
  for (const prompt of prompts ?? []) questionCounts.set(String(prompt.club_id), (questionCounts.get(String(prompt.club_id)) ?? 0) + 1);
  const reviewedByApp = new Set(reviewRows.filter((review) => Boolean(review.reviewed_at)).map((review) => String(review.application_id)));
  return <PageContainer><PageHeader title="Dashboard" meta="Your club’s application cycle at a glance" />
    <section aria-label="Application cycle summary" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Stat icon={Users} label="Submitted applications" value={String(total)} detail="All active submissions" />
      <Stat icon={ClipboardList} label="In review" value={String(inReview)} detail="Awaiting a final decision" />
      <Stat icon={FileQuestion} label="Reviewed" value={`${reviewedByApp.size}/${total}`} detail="Applicants with at least one officer review" />
      <Stat icon={BarChart3} label="Average rubric score" value={average} detail={`${rated.length} individual ratings`} />
    </section>
    <div className="mt-8 grid gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">
      <section><div className="mb-3 flex items-end justify-between gap-3"><div><p className="eyebrow">BY CLUB</p><h2 className="h2 mt-1">Cycle overview</h2></div><Link href="/club/applications" className="text-[14px] font-semibold text-blue-700 hover:underline">View all applications</Link></div>
        <div className="grid gap-4">{(clubs ?? []).map((club) => {
          const clubId = String(club.id);
          const clubApps = applicationRows.filter((app) => String(app.club_id) === clubId);
          const max = Math.max(1, clubApps.length);
          const cycle = cycleByClub.get(clubId);
          const cycleName = cycle ? `${String(cycle.term ?? "Recruitment")} ${String(cycle.year ?? "")}`.trim() : "Current application cycle";
          const deadline = cycle?.deadline_at ? new Date(String(cycle.deadline_at)).toLocaleDateString() : "No deadline listed";
          const cycleSummaries = cycles?.filter((item) => String(item.club_id) === clubId).map((item) => ({ id: String(item.id ?? ""), term: String(item.term ?? "winter") as CycleSummary["term"], year: Number(item.year ?? new Date().getFullYear()), opensAt: item.opens_at ? String(item.opens_at) : null, deadlineAt: item.deadline_at ? String(item.deadline_at) : null, decisionsAt: item.decisions_at ? String(item.decisions_at) : null })) ?? [];
          const override = typeof club.applications_open_override === "boolean" ? club.applications_open_override : null;
          const applicationStatus = getRecruitmentStatus(cycleSummaries, new Date(), override);
          return <article key={clubId} className="rounded-md border border-rule bg-surface p-5"><div className="flex flex-wrap items-start justify-between gap-4"><div><p className="eyebrow">{cycleName}</p><h3 className="h3 mt-1">{club.name}</h3><p className="meta mt-1 text-ink-3">{clubApps.length} submissions · deadline {deadline}</p></div><div className="flex flex-wrap gap-2"><Link className="inline-flex h-9 items-center rounded-sm border border-rule-strong px-3 text-[13px] font-medium hover:bg-hover-tint" href={`/club/applications/questions?clubId=${encodeURIComponent(clubId)}`}>Manage questions</Link><Link className="inline-flex h-9 items-center rounded-sm bg-blue-700 px-3 text-[13px] font-semibold text-white hover:bg-blue-600" href={`/club/scoring?clubId=${encodeURIComponent(clubId)}`}>Open scoring</Link></div></div>
            <ApplicationWindowControl clubId={clubId} isOpen={applicationStatus.kind === "open_now"} override={override} />
            <div className="mt-5 grid gap-2">{stages.map(([key, label, color]) => { const forClub = clubApps.filter((app) => String(app.review_status ?? "applied") === key).length; return <div key={key} className="grid grid-cols-[120px_minmax(0,1fr)_28px] items-center gap-3 text-[12px] text-ink-3"><span>{label}</span><span className="h-2 overflow-hidden rounded-full bg-surface-sunken"><span className={`block h-full rounded-full ${color}`} style={{ width: `${(forClub / max) * 100}%` }} /></span><span className="text-right tabular-nums">{forClub}</span></div>; })}</div>
            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1 border-t border-rule pt-3 text-[12px] text-ink-3"><span>{questionCounts.get(clubId) ?? 0} application questions</span><span>{clubApps.filter((app) => reviewedByApp.has(String(app.id))).length} applicants reviewed</span><span>{clubApps.filter((app) => ["accepted", "waitlisted", "rejected"].includes(String(app.review_status))).length} decisions</span></div>
          </article>;
        })}</div>
      </section>
      <aside className="h-fit rounded-md border border-rule bg-surface p-5"><p className="eyebrow">WORKSPACE</p><h2 className="h3 mt-1">Review tools</h2><div className="mt-4 grid gap-2"><Link href="/club/applications" className="rounded-sm border border-rule px-3 py-3 text-[14px] font-medium hover:bg-hover-tint">Open applications <span className="block text-[12px] font-normal text-ink-3">Review submissions, update stages, and download the applicant sheet.</span></Link><Link href={clubs?.[0] ? `/club/applications/questions?clubId=${encodeURIComponent(String(clubs[0].id))}` : "/club/applications"} className="rounded-sm border border-rule px-3 py-3 text-[14px] font-medium hover:bg-hover-tint">Manage application questions <span className="block text-[12px] font-normal text-ink-3">Create and organize the questions applicants see.</span></Link><Link href="/club/scoring" className="rounded-sm border border-rule px-3 py-3 text-[14px] font-medium hover:bg-hover-tint">Score and rank applicants <span className="block text-[12px] font-normal text-ink-3">Use officer rubric reviews and pairwise Elo comparisons.</span></Link><Link href="/club/posts" className="rounded-sm border border-rule px-3 py-3 text-[14px] font-medium hover:bg-hover-tint">Publish a club update <span className="block text-[12px] font-normal text-ink-3">Share an update with your applicants and followers.</span></Link></div></aside>
    </div>
  </PageContainer>;
}

function Stat({ icon: Icon, label, value, detail }: { icon: typeof Users; label: string; value: string; detail: string }) {
  return <article className="rounded-md border border-rule bg-surface p-4"><div className="flex items-center gap-2 text-ink-3"><Icon size={16} aria-hidden="true" /><p className="text-[12px] font-semibold uppercase tracking-wide">{label}</p></div><p className="mt-2 text-[28px] font-bold leading-none text-ink">{value}</p><p className="meta mt-2 text-ink-3">{detail}</p></article>;
}

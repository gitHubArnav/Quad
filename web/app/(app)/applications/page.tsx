import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckCircle2, FileText, type LucideIcon } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { PageContainer, PageHeader } from "@/components/quad/PageHeader";
import { ApplicationProgress } from "@/components/applications/ApplicationProgress";
import { countRequiredAnswers } from "@/lib/application-progress";
import { createClient } from "@/lib/supabase/server";
import { getClubIndex } from "@/lib/data/clubs";

export const metadata: Metadata = { title: "Applicant Portal" };

type ApplicationRow = { id: string; club_id: string; status: string; review_status: string; created_at: string };
type TrackerRow = { club_id: string; status: string; result_outcome: string | null };

export default async function ApplicantPortalPage() {
  const [supabase, directory] = await Promise.all([
    createClient(),
    getClubIndex(),
  ]);
  if (!supabase) redirect("/login?next=%2Fapplications");
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=%2Fapplications");

  const [applicationResult, promptResult, trackerResult] = await Promise.all([
    supabase.from("club_applications").select("id, club_id, status, review_status, created_at").eq("user_id", user.id).order("created_at", { ascending: false }),
    supabase.from("club_application_prompts").select("id, club_id, required, max_words"),
    supabase.from("tracker_entries").select("club_id, status, result_outcome").eq("user_id", user.id).eq("pipeline", "application"),
  ]);
  const applications = (applicationResult.data ?? []) as ApplicationRow[];
  const trackedClubs = (trackerResult.data ?? []) as TrackerRow[];
  const promptRows = promptResult.data ?? [];
  const promptCounts = new Map<string, number>();
  const promptsByClub = new Map<string, { id: string; required: boolean; maxWords: number | null }[]>();
  for (const row of promptRows) {
    const id = String(row.club_id);
    promptCounts.set(id, (promptCounts.get(id) ?? 0) + 1);
    promptsByClub.set(id, [...(promptsByClub.get(id) ?? []), { id: String(row.id), required: Boolean(row.required), maxWords: row.max_words ? Number(row.max_words) : null }]);
  }
  const applicationIds = applications.map((application) => application.id);
  const { data: answerRows } = applicationIds.length
    ? await supabase.from("club_application_answers").select("application_id, prompt_id, answer").in("application_id", applicationIds)
    : { data: [] };
  const answersByApplication = new Map<string, Record<string, string>>();
  for (const row of answerRows ?? []) {
    answersByApplication.set(String(row.application_id), {
      ...(answersByApplication.get(String(row.application_id)) ?? {}),
      [String(row.prompt_id)]: String(row.answer ?? ""),
    });
  }
  const clubs = directory.ok ? directory.clubs : [];
  const clubsById = new Map(clubs.map((club) => [club.id, club]));
  const appByClub = new Map<string, ApplicationRow>();
  for (const application of applications) {
    if (!appByClub.has(application.club_id)) appByClub.set(application.club_id, application);
  }
  const drafts = applications.filter((application) => application.status === "draft").length;
  const submitted = applications.filter((application) => application.status === "submitted").length;

  return (
    <PageContainer wide>
      <PageHeader title="Applicant Portal" />

      <div className="mt-8 grid gap-6 lg:grid-cols-[190px_minmax(0,1fr)] lg:gap-8">
        <aside className="lg:sticky lg:top-4 lg:self-start">
          <div className="rounded-md border border-rule bg-surface p-3">
            <p className="eyebrow px-2 py-1">APPLICATION MENU</p>
            <nav aria-label="Application sections" className="mt-1 flex gap-1 overflow-x-auto lg:flex-col">
              {[
                ["portal-overview", "Overview"],
                ["tracked-clubs", "Tracked clubs"],
                ["my-applications", "My applications"],
              ].map(([id, label]) => (
                <a key={id} href={`#${id}`} className="shrink-0 rounded-sm px-2 py-2 text-[14px] font-medium text-ink-2 hover:bg-hover-tint hover:text-ink">{label}</a>
              ))}
            </nav>
          </div>
        </aside>

        <div className="min-w-0">
      <section id="portal-overview" aria-label="Application overview" className="mx-auto grid max-w-3xl scroll-mt-4 overflow-hidden rounded-md border border-rule bg-surface sm:grid-cols-2">
        <Overview icon={FileText} label="In progress" value={drafts} detail="Drafts you can continue" />
        <Overview icon={CheckCircle2} label="Submitted" value={submitted} detail="Applications sent to clubs" />
      </section>

      <section id="tracked-clubs" className="mt-10 scroll-mt-20">
        <h2 className="h2">Tracked clubs</h2>
        {trackedClubs.length ? (
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {trackedClubs.map((tracked) => {
              const club = clubsById.get(tracked.club_id);
              if (!club) return null;
              const application = appByClub.get(tracked.club_id);
              const hasForm = (promptCounts.get(tracked.club_id) ?? 0) > 0;
              const isSubmitted = application?.status === "submitted";
              const statusText = isSubmitted ? decisionLabel(application.review_status) : application ? "Draft in progress" : "Not submitted";
              const progress = application ? countRequiredAnswers(promptsByClub.get(tracked.club_id) ?? [], answersByApplication.get(application.id) ?? {}) : null;
              const href = hasForm ? `/clubs/${club.slug}/apply` : `/clubs/${club.slug}`;
              const actionText = hasForm ? (isSubmitted ? "View application" : application ? "Continue application" : "Start application") : "View club";
              return (
                <article key={tracked.club_id} className="flex flex-wrap items-center justify-between gap-4 rounded-md border border-rule bg-surface p-5">
                  <div className="min-w-0"><p className="eyebrow">{club.category}</p><h3 className="mt-1 truncate text-[17px] font-semibold text-ink">{club.name}</h3><p className="meta mt-1 text-ink-3">{statusText}</p></div>
                  {progress && <ApplicationProgress {...progress} submitted={isSubmitted} className="w-full p-3" />}
                  <ButtonLink href={href} variant={isSubmitted ? "secondary" : "primary"}>{actionText}</ButtonLink>
                  {!hasForm && <p className="w-full text-[13px] text-ink-3">This club hasn’t published application questions in Quad yet.</p>}
                </article>
              );
            })}
          </div>
        ) : (
          <div className="mt-4 rounded-md border border-rule bg-surface p-6">
            <h3 className="text-[17px] font-semibold text-ink">No tracked clubs yet</h3>
            <p className="mt-1 text-[14px] leading-6 text-ink-3">Track clubs in Explore to see their applications here.</p>
            <ButtonLink href="/explore" variant="secondary" className="mt-4">Explore clubs</ButtonLink>
          </div>
        )}
      </section>

      <section id="my-applications" className="mt-10 scroll-mt-20">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div><p className="eyebrow">YOUR WORKSPACE</p><h2 className="h2 mt-1">My applications</h2></div>
          <Link href="/tracker" className="text-[14px] font-medium text-blue-700 hover:underline">Open application tracker</Link>
        </div>
        {applications.length ? (
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {applications.map((application) => {
              const club = clubsById.get(application.club_id);
              if (!club) return null;
              const isSubmitted = application.status === "submitted";
              const progress = countRequiredAnswers(promptsByClub.get(application.club_id) ?? [], answersByApplication.get(application.id) ?? {});
              return (
                <article key={application.id} className="flex flex-col justify-between gap-4 rounded-md border border-rule bg-surface p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0"><p className="eyebrow">{club.category}</p><h3 className="mt-1 truncate text-[18px] font-semibold text-ink">{club.name}</h3><p className="meta mt-1 text-ink-3">{promptCounts.get(club.id) ?? 0} essay prompts</p></div>
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-[12px] font-semibold ${isSubmitted ? "bg-green-50 text-green-800" : "bg-blue-50 text-blue-800"}`}>{isSubmitted ? decisionLabel(application.review_status) : "Draft"}</span>
                  </div>
                  <ApplicationProgress {...progress} submitted={isSubmitted} className="p-3" />
                  <div className="mt-5 flex items-center justify-between gap-3">
                    <p className="meta text-ink-3">{isSubmitted ? "The club’s latest decision is reflected in your tracker." : "Pick up where you left off."}</p>
                    <Link href={`/clubs/${club.slug}/apply`} className="shrink-0 text-[14px] font-semibold text-blue-700 hover:underline">{isSubmitted ? "View" : "Continue"} <span aria-hidden="true">→</span></Link>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <p className="mt-4 rounded-md border border-rule bg-surface p-5 text-[14px] text-ink-3">Your applications will appear here.</p>
        )}
      </section>
        </div>
      </div>
    </PageContainer>
  );
}

function decisionLabel(status: string) {
  return ({ applied: "Submitted", coffee_chat: "Coffee chat", interview: "Interview", accepted: "Accepted", waitlisted: "Waitlisted", rejected: "Not selected" } as Record<string, string>)[status] ?? "Submitted";
}

function Overview({ icon: Icon, label, value, detail }: { icon: LucideIcon; label: string; value: number; detail: string }) {
  return <div className="flex items-center justify-center gap-4 border-b border-rule p-5 last:border-b-0 sm:border-b-0 sm:border-r sm:last:border-r-0"><span className="flex size-10 shrink-0 items-center justify-center rounded-sm bg-surface-sunken text-blue-700"><Icon size={18} strokeWidth={1.75} aria-hidden="true" /></span><div><p className="meta text-ink-3">{label}</p><p className="text-[23px] font-semibold leading-7 text-ink">{value}</p><p className="meta text-ink-3">{detail}</p></div></div>;
}

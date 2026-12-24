import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ApplicationOverview } from "@/components/applications/ApplicationOverview";
import { ButtonLink } from "@/components/ui/Button";
import { PageContainer, PageHeader } from "@/components/quad/PageHeader";
import { ApplicationProgress } from "@/components/applications/ApplicationProgress";
import { countRequiredAnswers } from "@/lib/application-progress";
import { createClient } from "@/lib/supabase/server";
import { getClubIndex } from "@/lib/data/clubs";
import { WithdrawApplicationForm } from "./withdraw-application-form";
import { RemoveDraftApplicationForm } from "./remove-draft-application-form";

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
  const { data: deadlineRows } = applications.length
    ? await supabase.from("clubs").select("id, application_deadline_at").in("id", [...new Set(applications.map((a) => a.club_id))])
    : { data: [] };
  const deadlinesByClub = new Map((deadlineRows ?? []).map((row) => [String(row.id), row.application_deadline_at ? new Date(row.application_deadline_at).getTime() : null]));
  if (!deadlinesByClub.get("quad")) deadlinesByClub.set("quad", Date.parse("2027-01-02T07:59:59.000Z"));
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
  const inProgressClubs = trackedClubs.filter((tracked) => appByClub.get(tracked.club_id)?.status !== "submitted");

  return (
    <PageContainer wide>
      <PageHeader title="Applicant Portal" />

      <div className="mt-8 min-w-0">
      <div id="portal-overview" className="mx-auto max-w-3xl scroll-mt-4">
        <ApplicationOverview drafts={drafts} submitted={submitted} />
      </div>

      <section id="tracked-clubs" className="mt-10 scroll-mt-20">
        <h2 className="h2">In progress</h2>
        {inProgressClubs.length ? (
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {inProgressClubs.map((tracked) => {
              const club = clubsById.get(tracked.club_id);
              if (!club) return null;
              const application = appByClub.get(tracked.club_id);
              const hasForm = (promptCounts.get(tracked.club_id) ?? 0) > 0;
              const statusText = application ? "Draft in progress" : "Not submitted";
              const progress = application ? countRequiredAnswers(promptsByClub.get(tracked.club_id) ?? [], answersByApplication.get(application.id) ?? {}) : null;
              const href = hasForm ? `/clubs/${club.slug}/apply` : `/clubs/${club.slug}`;
              const actionText = hasForm ? (application ? "Continue application" : "Start application") : "View club";
              return (
                <article key={tracked.club_id} className="flex flex-wrap items-center justify-between gap-4 rounded-md border border-rule bg-surface p-5">
                  <div className="min-w-0"><p className="eyebrow">{club.category}</p><h3 className="mt-1 truncate text-[17px] font-semibold text-ink">{club.name}</h3><p className="meta mt-1 text-ink-3">{statusText}</p></div>
                  {progress && <ApplicationProgress {...progress} submitted={false} className="w-full p-3" />}
                  <ButtonLink href={href} variant="primary">{actionText}</ButtonLink>
                  {!hasForm && <p className="w-full text-[13px] text-ink-3">This club hasn’t published application questions in Quad yet.</p>}
                </article>
              );
            })}
          </div>
        ) : trackedClubs.length ? (
          <div className="mt-4 rounded-md border border-rule bg-surface p-6">
            <h3 className="text-[17px] font-semibold text-ink">Nothing in progress</h3>
            <p className="mt-1 text-[14px] leading-6 text-ink-3">Your submitted applications are listed under My applications.</p>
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
                  {!isSubmitted && <ApplicationProgress {...progress} submitted={false} className="p-3" />}
                  <div className="mt-5 flex items-center justify-between gap-3">
                    <p className="meta text-ink-3">{application.review_status === "withdrawn" ? "You withdrew this application." : isSubmitted ? "The club’s latest decision is reflected in your tracker." : "Pick up where you left off."}</p>
                    <div className="flex flex-wrap items-center justify-end gap-3">
                      <Link href={`/clubs/${club.slug}/apply`} className="shrink-0 text-[14px] font-semibold text-blue-700 hover:underline">{isSubmitted ? "View" : "Continue"}{!isSubmitted && <span aria-hidden="true"> →</span>}</Link>
                      {isSubmitted && application.review_status === "applied" && (deadlinesByClub.get(application.club_id) ?? 0) > Date.now() && <WithdrawApplicationForm applicationId={application.id} />}
                      {!isSubmitted && <RemoveDraftApplicationForm applicationId={application.id} clubName={club.name} />}
                    </div>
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
    </PageContainer>
  );
}

function decisionLabel(status: string) {
  return ({ applied: "Submitted", coffee_chat: "Coffee chat", interview: "Interview", accepted: "Accepted", waitlisted: "Waitlisted", rejected: "Not selected", withdrawn: "Withdrawn" } as Record<string, string>)[status] ?? "Submitted";
}

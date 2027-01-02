import type { Metadata } from "next";
import { currentTime } from "@/lib/dates";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ApplicationOverview } from "@/components/applications/ApplicationOverview";
import { Button, ButtonLink } from "@/components/ui/Button";
import { PageContainer, PageHeader } from "@/components/quad/PageHeader";
import { ApplicationProgress } from "@/components/applications/ApplicationProgress";
import { countRequiredAnswers } from "@/lib/application-progress";
import { createClient } from "@/lib/supabase/server";
import { getClubIndex, mapLegacyDirectory } from "@/lib/data/clubs";
import { ClubAvatar } from "@/components/quad/ClubBits";
import { RemoveDraftApplicationForm } from "./remove-draft-application-form";
import { WithdrawApplicationForm } from "./withdraw-application-form";
import { getStudentClubPosts } from "@/lib/data/clubs";
import { ClubUpdates } from "@/components/posts/ClubUpdates";
import { StudentScheduling } from "@/components/applications/StudentScheduling";
import { getRecruitmentStatus } from "@/lib/recruitment";
import { applicationChannelForClub } from "@/lib/application-clubs";

export const metadata: Metadata = { title: "Applicant Portal" };

type ApplicationRow = { id: string; club_id: string; status: string; review_status: string; created_at: string; track_ids: string[] };

export default async function ApplicantPortalPage() {
  const [supabase, directory] = await Promise.all([
    createClient(),
    getClubIndex(),
  ]);
  if (!supabase) redirect("/login?next=%2Fapplications");
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=%2Fapplications");

  const [studentPosts, trackedForPosts, appliedForPosts] = await Promise.all([
    getStudentClubPosts(user.id),
    supabase.from("tracker_entries").select("club_id").eq("user_id", user.id),
    supabase.from("club_applications").select("club_id").eq("user_id", user.id).eq("status", "submitted"),
  ]);
  const hasPostConnections = (trackedForPosts.data?.length ?? 0) > 0 || (appliedForPosts.data?.length ?? 0) > 0;

  const [applicationResult, promptResult] = await Promise.all([
    supabase.from("club_applications").select("*").eq("user_id", user.id).order("created_at", { ascending: false }),
    supabase.from("club_application_prompts").select("id, club_id, required, max_words"),
  ]);
  const applications = (applicationResult.data ?? []) as ApplicationRow[];
  const trackIds = [...new Set(applications.flatMap((a) => a.track_ids ?? []))];
  const { data: trackRows } = trackIds.length ? await supabase.from("club_recruitment_tracks").select("id, name").in("id", trackIds) : { data: [] };
  const trackNames = new Map((trackRows ?? []).map((t) => [String(t.id), String(t.name)]));
  const { data: deadlineRows } = applications.length
    ? await supabase.from("clubs").select("id, application_deadline_at").in("id", [...new Set(applications.map((a) => a.club_id))])
    : { data: [] };
  const now = currentTime();
  const deadlinesByClub = new Map((deadlineRows ?? []).map((row) => [String(row.id), row.application_deadline_at ? new Date(row.application_deadline_at).getTime() : null]));
  if (!deadlinesByClub.get("quad")) deadlinesByClub.set("quad", Date.parse("2027-01-02T07:59:59.000Z"));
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
  const trackedClubIds = [...new Set((trackedForPosts.data ?? []).map((row) => String(row.club_id)))];
  const { data: trackedApplyRows } = trackedClubIds.length
    ? await supabase.from("clubs").select("id, apply_url").in("id", trackedClubIds)
    : { data: [] };
  const applyUrls = new Map((trackedApplyRows ?? []).map((row) => [String(row.id), row.apply_url ? String(row.apply_url) : null]));
  const missingClubIds = [...new Set([...trackedClubIds, ...applications.map((a) => String(a.club_id))])].filter((id) => !clubsById.has(id));
  if (missingClubIds.length) {
    const missingClubs = await supabase.from("clubs")
      .select("id, name, slug, organization_categories, category_tags, membership_type, logo_url")
      .in("id", missingClubIds);
    let rows: Parameters<typeof mapLegacyDirectory>[0] = missingClubs.data ?? [];
    if (missingClubs.error) {
      const fallback = await supabase.from("clubs").select("id, name, slug, organization_categories, category_tags, membership_type").in("id", missingClubIds);
      rows = fallback.data ?? [];
    }
    for (const club of mapLegacyDirectory(rows)) clubsById.set(club.id, club);
  }
  const appByClub = new Map<string, ApplicationRow>();
  for (const application of applications) {
    if (!appByClub.has(application.club_id)) appByClub.set(application.club_id, application);
  }
  const drafts = applications.filter((application) => application.status === "draft").length;
  const submittedApplications = applications.filter((application) => application.status === "submitted");
  const inProgressClubIds = new Set(
    applications.filter((application) => application.status === "draft").map((application) => application.club_id),
  );

  return (
    <PageContainer wide>
      <PageHeader title="Applicant Portal" />

      <div className="mt-8 min-w-0">
      <div id="portal-overview" className="mx-auto max-w-3xl scroll-mt-4">
        <ApplicationOverview drafts={drafts} submitted={submittedApplications.length} />
      </div>

      <ClubUpdates posts={studentPosts} hasConnections={hasPostConnections} />
      <StudentScheduling applications={applications.filter((a) => a.status === "submitted" && a.review_status !== "withdrawn")} clubNames={Object.fromEntries([...clubsById].map(([id, club]) => [id, club.name]))} />

      <section id="tracked-clubs" className="mt-10 scroll-mt-20">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="h2">Tracked clubs</h2>
          <Link href="/tracker" className="text-[14px] font-medium text-blue-700 hover:underline">Open tracker</Link>
        </div>
        {trackedClubIds.length ? (
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {trackedClubIds.map((id) => {
              const club = clubsById.get(id);
              if (!club) return null;
              const applicationStatus = getRecruitmentStatus(club.cycles, new Date(now), club.applicationsOpenOverride ?? null);
              const channel = applicationChannelForClub(club.name);
              const hasForm = (promptCounts.get(id) ?? 0) > 0;
              const applyUrl = applyUrls.get(id) ?? null;
              const canApply = applicationStatus.kind === "open_now" && (
                (channel === "quad" && hasForm) || (channel === "external" && !!applyUrl)
              );
              return (
                <article key={id} className="flex min-w-0 items-center gap-3 rounded-md border border-rule bg-surface p-4">
                  <ClubAvatar name={club.name} category={club.category} logoUrl={club.logoUrl} size={48} />
                  <div className="min-w-0 flex-1">
                    <p className="eyebrow">{club.category}</p>
                    <h3 className="truncate text-[17px] font-semibold text-ink">{club.name}</h3>
                    <p className="meta mt-1 flex items-center gap-2 text-ink-3">
                      <span aria-hidden="true" className={`inline-block size-2 shrink-0 rounded-full ${canApply ? "bg-green-600" : "bg-red-600"}`} />
                      <span>{canApply ? "Applications open" : "Applications closed"}</span>
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <ButtonLink href={`/clubs/${club.slug}`} size="sm">View club</ButtonLink>
                    {canApply && channel === "external" && applyUrl ? (
                      <ButtonLink href={applyUrl} external variant="primary" size="sm">Apply</ButtonLink>
                    ) : canApply ? (
                      <ButtonLink href={`/clubs/${club.slug}/apply`} variant="primary" size="sm">Apply</ButtonLink>
                    ) : (
                      <Button variant="primary" size="sm" disabled aria-label={`Apply to ${club.name} (applications closed)`}>Apply</Button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <p className="mt-4 rounded-md border border-rule bg-surface p-5 text-[14px] text-ink-3">No tracked clubs yet. <Link href="/explore" className="font-medium text-blue-700 hover:underline">Explore clubs</Link></p>
        )}
      </section>

      <section id="in-progress" className="mt-10 scroll-mt-20">
        <h2 className="h2">In progress</h2>
        {inProgressClubIds.size ? (
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {[...inProgressClubIds].map((clubId) => {
              const club = clubsById.get(clubId);
              if (!club) return null;
              const application = appByClub.get(clubId);
              const hasForm = (promptCounts.get(clubId) ?? 0) > 0;
              const statusText = application ? "Draft in progress" : "Not submitted";
              const progress = application ? countRequiredAnswers(promptsByClub.get(clubId) ?? [], answersByApplication.get(application.id) ?? {}) : null;
              const href = hasForm ? `/clubs/${club.slug}/apply` : `/clubs/${club.slug}`;
              const actionText = hasForm ? (application ? "Continue application" : "Start application") : "View club";
              return (
                <article key={clubId} className="flex flex-wrap items-center justify-between gap-4 rounded-md border border-rule bg-surface p-5">
                  <div className="min-w-0"><p className="eyebrow">{club.category}</p><h3 className="mt-1 truncate text-[17px] font-semibold text-ink">{club.name}</h3><p className="meta mt-1 text-ink-3">{statusText}</p></div>
                  {progress && <ApplicationProgress {...progress} submitted={false} className="w-full p-3" />}
                  <div className="flex flex-wrap items-center gap-3">
                    <ButtonLink href={href} variant="primary">{actionText}</ButtonLink>
                    {application?.status === "draft" && <RemoveDraftApplicationForm applicationId={application.id} clubName={club.name} />}
                  </div>
                  {!hasForm && <p className="w-full text-[13px] text-ink-3">This club hasn’t published application questions in Quad yet.</p>}
                </article>
              );
            })}
          </div>
        ) : (
          <div className="mt-4 rounded-md border border-rule bg-surface p-6">
            <p className="text-[14px] leading-6 text-ink-3">No club applications in progress.</p>
          </div>
        )}
      </section>

      <section id="my-applications" className="mt-10 scroll-mt-20">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="h2">My submissions</h2>
          <Link href="/tracker" className="text-[14px] font-medium text-blue-700 hover:underline">Open application tracker</Link>
        </div>
        {submittedApplications.length ? (
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {submittedApplications.map((application) => {
              const club = clubsById.get(application.club_id);
              if (!club) return null;
              return (
                <article key={application.id} className="flex flex-col justify-between gap-4 rounded-md border border-rule bg-surface p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0"><p className="eyebrow">{club.category}</p><h3 className="mt-1 truncate text-[18px] font-semibold text-ink">{club.name}</h3><p className="meta mt-1 text-ink-3">{application.track_ids?.length ? application.track_ids.map((id) => trackNames.get(id) ?? "Archived track").join(", ") : `${promptCounts.get(club.id) ?? 0} essay prompts`}</p></div>
                    <span className="shrink-0 rounded-full bg-green-50 px-2.5 py-1 text-[12px] font-semibold text-green-800">{decisionLabel(application.review_status)}</span>
                  </div>
                  <div className="mt-5 flex items-center justify-between gap-3">
                    <p className="meta text-ink-3">{application.review_status === "withdrawn" ? "You withdrew this application." : "The club’s latest decision is reflected in your tracker."}</p>
                    <div className="flex flex-wrap items-center justify-end gap-3">
                      <Link href={`/clubs/${club.slug}/apply`} className="shrink-0 text-[14px] font-semibold text-blue-700 hover:underline">View</Link>
                      {application.review_status === "applied" && (deadlinesByClub.get(application.club_id) ?? 0) > now && <WithdrawApplicationForm applicationId={application.id} />}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <p className="mt-4 rounded-md border border-rule bg-surface p-5 text-[14px] text-ink-3">No submissions yet.</p>
        )}
      </section>
      </div>
    </PageContainer>
  );
}

function decisionLabel(status: string) {
  return ({ applied: "Submitted", coffee_chat: "Coffee chat", interview: "Interview", accepted: "Accepted", waitlisted: "Waitlisted", rejected: "Not selected", withdrawn: "Withdrawn" } as Record<string, string>)[status] ?? "Submitted";
}

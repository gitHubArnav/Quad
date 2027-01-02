import { redirect } from "next/navigation";
import { getClubPortalSession } from "@/lib/data/club-portal";
import { isEmailConfigured } from "@/lib/env";
import { ReviewWorkspace, type ReviewApplication, type ReviewClub } from "./review-workspace";

type Row = Record<string, unknown>;
const validStages = new Set(["applied", "coffee_chat", "interview", "accepted", "waitlisted", "rejected", "withdrawn"]);

function portfolioLinks(answers: string[]) {
  const links = new Set<string>();
  for (const answer of answers) {
    for (const match of answer.matchAll(/https?:\/\/[^\s<>"')]+/gi)) {
      const value = match[0].replace(/[.,;!?]+$/, "");
      try {
        const parsed = new URL(value);
        if (parsed.protocol === "https:" || parsed.protocol === "http:") links.add(parsed.toString());
      } catch {
        // Ignore malformed links in applicant-provided answers.
      }
    }
  }
  return [...links];
}

export default async function ClubApplicationsPage() {
  const portal = await getClubPortalSession();
  if (!portal) redirect(`/club-login?next=${encodeURIComponent("/club/applications")}`);
  const { supabase, user, clubIds: ids } = portal;
  if (!ids.length) return <main className="mx-auto max-w-3xl py-12"><p className="eyebrow">CLUB PORTAL</p><h1 className="h1 mt-2">Applications</h1><p className="mt-3 text-ink-3">No club has been assigned to this account yet. Ask a Quad admin to invite you.</p></main>;

  const [{ data: clubRows }, { data: appRows }] = await Promise.all([
    supabase.from("clubs").select("id, name, applications_open_override").in("id", ids).order("name"),
    supabase.from("club_applications").select("*").in("club_id", ids).eq("status", "submitted").order("created_at", { ascending: false }),
  ]);
  const { data: cycles } = await supabase.from("recruitment_cycles").select("club_id, opens_at, deadline_at").in("club_id", ids);
  const apps = (appRows ?? []) as Row[];
  const applicationIds = apps.map((app) => String(app.id));
  const clubIds = (clubRows ?? []).map((club) => String(club.id));
  const [{ data: reviewerAssignments }, { data: answers }, { data: prompts }, { data: files }, { data: reviewRows }, auditResult, { data: tracks }] = await Promise.all([
    supabase.from("club_admins").select("club_id, user_id").in("club_id", clubIds),
    applicationIds.length ? supabase.from("club_application_answers").select("application_id, prompt_id, answer").in("application_id", applicationIds) : Promise.resolve({ data: [] }),
    clubIds.length ? supabase.from("club_application_prompts").select("id, club_id, prompt, sort_order").in("club_id", clubIds).order("sort_order") : Promise.resolve({ data: [] }),
    applicationIds.length ? supabase.from("club_application_files").select("application_id, storage_path, file_name").in("application_id", applicationIds) : Promise.resolve({ data: [] }),
    applicationIds.length ? supabase.from("club_application_reviews").select("application_id, officer_id, rating, notes, reviewed_at").in("application_id", applicationIds) : Promise.resolve({ data: [] }),
    applicationIds.length ? supabase.from("club_applications").select("id, review_status_updated_at, review_status_updated_by").in("id", applicationIds) : Promise.resolve({ data: [] }),
    supabase.from("club_recruitment_tracks").select("id, club_id, name").in("club_id", clubIds),
  ]);
  const auditRows = ("data" in auditResult ? auditResult.data ?? [] : []) as Row[];
  const officerIds = [...new Set([
    ...(reviewerAssignments ?? []).map((row) => String(row.user_id)),
    ...auditRows.map((row) => String(row.review_status_updated_by ?? "")).filter(Boolean),
    ...apps.map((app) => String(app.user_id)),
  ])];
  const { data: profiles } = officerIds.length
    ? await supabase.from("profiles").select("id, display_name, email").in("id", officerIds)
    : { data: [] };
  const profileById = new Map((profiles ?? []).map((row) => [String(row.id), row]));
  const promptById = new Map((prompts ?? []).map((row) => [String(row.id), String(row.prompt)]));
  const answerByApp = new Map<string, { prompt: string; answer: string }[]>();
  for (const answer of answers ?? []) {
    const list = answerByApp.get(String(answer.application_id)) ?? [];
    list.push({ prompt: promptById.get(String(answer.prompt_id)) ?? "Application response", answer: String(answer.answer ?? "") });
    answerByApp.set(String(answer.application_id), list);
  }
  const fileByApp = new Map((files ?? []).map((file) => [String(file.application_id), file]));
  const reviewsByApp = new Map<string, Row[]>();
  for (const review of reviewRows ?? []) {
    const list = reviewsByApp.get(String(review.application_id)) ?? [];
    list.push(review as Row);
    reviewsByApp.set(String(review.application_id), list);
  }
  const reviewersByClub = new Map<string, number>();
  for (const assignment of reviewerAssignments ?? []) reviewersByClub.set(String(assignment.club_id), (reviewersByClub.get(String(assignment.club_id)) ?? 0) + 1);
  const auditByApp = new Map(auditRows.map((row) => [String(row.id), row]));
  const nameCounts = new Map<string, number>();
  for (const app of apps) {
    const name = String(profileById.get(String(app.user_id))?.display_name ?? "").trim().toLocaleLowerCase().replace(/\s+/g, " ");
    if (name) nameCounts.set(name, (nameCounts.get(name) ?? 0) + 1);
  }
  const loadedApplications: ReviewApplication[] = await Promise.all(apps.map(async (app) => {
    const appId = String(app.id);
    const applicant = profileById.get(String(app.user_id));
    const stageValue = String(app.review_status ?? "applied");
    const stage = (validStages.has(stageValue) ? stageValue : "applied") as ReviewApplication["stage"];
    const reviews = reviewsByApp.get(appId) ?? [];
    const currentReview = reviews.find((review) => String(review.officer_id) === user.id);
    const audit = auditByApp.get(appId);
    const changer = audit?.review_status_updated_by ? profileById.get(String(audit.review_status_updated_by)) : null;
    const resume = fileByApp.get(appId);
    let resumeUrl: string | null = null;
    if (resume?.storage_path) {
      const { data } = await supabase.storage.from("application-resumes").createSignedUrl(String(resume.storage_path), 60 * 60, { download: false });
      resumeUrl = data?.signedUrl ?? null;
    }
    const responses = answerByApp.get(appId) ?? [];
    const normalizedName = String(applicant?.display_name ?? "").trim().toLocaleLowerCase().replace(/\s+/g, " ");
    return {
      id: appId,
      clubId: String(app.club_id),
      clubName: String((clubRows ?? []).find((club) => String(club.id) === String(app.club_id))?.name ?? "Club"),
      name: String(applicant?.display_name ?? "Applicant"),
      email: String(applicant?.email ?? ""),
      submittedAt: String(app.created_at),
      stage,
      answers: responses,
      resumeUrl,
      resumeName: resume?.file_name ? String(resume.file_name) : null,
      portfolioLinks: [...new Set([...((app.portfolio_urls ?? []) as string[]), ...portfolioLinks(responses.map((response) => response.answer))])],
      tracks: ((app.track_ids ?? []) as string[]).map((id) => String((tracks ?? []).find((track) => String(track.id) === id)?.name ?? "Archived track")),
      rating: currentReview?.rating == null ? null : Number(currentReview.rating),
      notes: String(currentReview?.notes ?? ""),
      reviewedAt: currentReview?.reviewed_at ? String(currentReview.reviewed_at) : null,
      reviewCount: reviews.filter((review) => Boolean(review.reviewed_at)).length,
      reviewerCount: Math.max(1, reviewersByClub.get(String(app.club_id)) ?? 0),
      lastChangedAt: audit?.review_status_updated_at ? String(audit.review_status_updated_at) : null,
      lastChangedBy: changer?.display_name ? String(changer.display_name) : audit?.review_status_updated_by ? "Club officer" : null,
      duplicate: Boolean(normalizedName && (nameCounts.get(normalizedName) ?? 0) > 1),
    };
  }));
  const now = Date.now();
  const clubs: ReviewClub[] = (clubRows ?? []).map((club) => ({
    id: String(club.id),
    name: String(club.name),
    tracks: (tracks ?? []).filter((track) => String(track.club_id) === String(club.id)).map((track) => String(track.name)),
    applications: loadedApplications.filter((app) => app.clubId === String(club.id)),
    applicationsLive: club.applications_open_override === true || (club.applications_open_override !== false && (cycles ?? []).some((cycle) => String(cycle.club_id) === String(club.id) && cycle.opens_at && cycle.deadline_at && Date.parse(String(cycle.opens_at)) <= now && now < Date.parse(String(cycle.deadline_at)))),
  }));

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 md:px-8">
      <p className="eyebrow">CLUB PORTAL</p>
      <h1 className="h1 mt-2">Applications</h1>
      <p className="mt-2 text-ink-3">Review submissions, compare officer feedback, and update decisions. Applicants&apos; trackers update automatically when you change their stage.</p>
      <ReviewWorkspace clubs={clubs} emailConfigured={isEmailConfigured()} />
    </main>
  );
}

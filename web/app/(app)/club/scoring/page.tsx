import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ScoringWorkspace, type ScoringApplicant, type ScoringClub } from "./scoring-workspace";

export default async function ClubScoringPage({ searchParams }: { searchParams: Promise<{ clubId?: string | string[] }> }) {
  const params = await searchParams;
  const requestedClubId = Array.isArray(params.clubId) ? params.clubId[0] : params.clubId;
  const supabase = await createClient();
  if (!supabase) redirect("/club-login");
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/club-login?next=%2Fclub%2Fscoring");
  const { data: assignments } = await supabase.from("club_admins").select("club_id").eq("user_id", user.id);
  const ids = [...new Set((assignments ?? []).map((item) => String(item.club_id)))];
  const { data: clubRows } = ids.length ? await supabase.from("clubs").select("id, name").in("id", ids).order("name") : { data: [] };
  const clubs: ScoringClub[] = (clubRows ?? []).map((club) => ({ id: String(club.id), name: String(club.name) }));
  const selectedId = clubs.some((club) => club.id === requestedClubId) ? requestedClubId! : clubs[0]?.id ?? "";
  if (!selectedId) return <main className="mx-auto max-w-3xl px-4 py-12"><p className="eyebrow">CLUB PORTAL</p><h1 className="h1 mt-2">Scoring</h1><p className="mt-3 text-ink-3">No club has been assigned to this account yet. Ask a Quad admin to invite you.</p></main>;
  const { data: latestCycles } = await supabase.from("recruitment_cycles").select("opens_at").eq("club_id", selectedId).order("year", { ascending: false }).order("opens_at", { ascending: false }).limit(1);
  let appQuery = supabase.from("club_applications").select("id, user_id, review_status, created_at").eq("club_id", selectedId).eq("status", "submitted").neq("review_status", "withdrawn");
  const opensAt = latestCycles?.[0]?.opens_at;
  if (opensAt) appQuery = appQuery.gte("created_at", opensAt);
  const { data: appRows } = await appQuery.order("created_at", { ascending: true });
  const apps = appRows ?? [];
  const appIds = apps.map((app) => String(app.id));
  const applicantIds = [...new Set(apps.map((app) => String(app.user_id)))];
  const [{ data: profiles }, { data: prompts }, { data: answers }, { data: files }, { data: rubricReviews }, ratingsResult, matchupsResult] = await Promise.all([
    applicantIds.length ? supabase.from("profiles").select("id, display_name, email, year, majors").in("id", applicantIds) : Promise.resolve({ data: [] }),
    supabase.from("club_application_prompts").select("id, prompt, max_words, sort_order").eq("club_id", selectedId).order("sort_order"),
    appIds.length ? supabase.from("club_application_answers").select("application_id, prompt_id, answer").in("application_id", appIds) : Promise.resolve({ data: [] }),
    appIds.length ? supabase.from("club_application_files").select("application_id, storage_path, file_name").in("application_id", appIds) : Promise.resolve({ data: [] }),
    appIds.length ? supabase.from("club_application_reviews").select("application_id, rating").in("application_id", appIds) : Promise.resolve({ data: [] }),
    appIds.length ? supabase.from("club_application_elo_ratings").select("application_id, rating, comparisons").in("application_id", appIds) : Promise.resolve({ data: [], error: null }),
    appIds.length ? supabase.from("club_application_elo_matchups").select("left_application_id, right_application_id").eq("club_id", selectedId).eq("reviewer_id", user.id) : Promise.resolve({ data: [], error: null }),
  ]);
  const ratings = ratingsResult.data;
  const matchups = matchupsResult.data;
  const profileById = new Map((profiles ?? []).map((row) => [String(row.id), row]));
  const promptById = new Map((prompts ?? []).map((row) => [String(row.id), { prompt: String(row.prompt), maxWords: row.max_words == null ? null : Number(row.max_words), order: Number(row.sort_order ?? 0) }]));
  const answerByApp = new Map<string, { prompt: string; answer: string; maxWords: number | null; order: number }[]>();
  for (const answer of answers ?? []) {
    const prompt = promptById.get(String(answer.prompt_id));
    answerByApp.set(String(answer.application_id), [...(answerByApp.get(String(answer.application_id)) ?? []), { prompt: prompt?.prompt ?? "Application response", answer: String(answer.answer ?? ""), maxWords: prompt?.maxWords ?? null, order: prompt?.order ?? 0 }]);
  }
  const fileByApp = new Map((files ?? []).map((file) => [String(file.application_id), file]));
  const ratingByApp = new Map((ratings ?? []).map((rating) => [String(rating.application_id), { rating: Number(rating.rating), comparisons: Number(rating.comparisons) }]));
  const rubricByApp = new Map<string, number[]>();
  for (const review of rubricReviews ?? []) if (review.rating !== null) rubricByApp.set(String(review.application_id), [...(rubricByApp.get(String(review.application_id)) ?? []), Number(review.rating)]);
  const applicants: ScoringApplicant[] = await Promise.all(apps.map(async (app) => {
    const file = fileByApp.get(String(app.id));
    let resumeUrl: string | null = null;
    if (file?.storage_path) {
      const { data } = await supabase.storage.from("application-resumes").createSignedUrl(String(file.storage_path), 60 * 60, { download: false });
      resumeUrl = data?.signedUrl ?? null;
    }
    const profile = profileById.get(String(app.user_id));
    const rating = ratingByApp.get(String(app.id));
    const rubric = rubricByApp.get(String(app.id)) ?? [];
    const rubricAverage = rubric.length ? Number((rubric.reduce((sum, value) => sum + value, 0) / rubric.length).toFixed(1)) : null;
    return { id: String(app.id), name: String(profile?.display_name ?? "Applicant"), email: String(profile?.email ?? ""), year: profile?.year ? String(profile.year) : null, majors: Array.isArray(profile?.majors) ? profile.majors.map(String) : [], submittedAt: String(app.created_at), stage: String(app.review_status ?? "applied"), answers: (answerByApp.get(String(app.id)) ?? []).sort((a, b) => a.order - b.order), resumeUrl, resumeName: file?.file_name ? String(file.file_name) : null, rating: rating?.rating ?? 1200, comparisons: rating?.comparisons ?? 0, rubricAverage, rubricCount: rubric.length };
  }));
  const seenPairs = (matchups ?? []).map((match) => [String(match.left_application_id), String(match.right_application_id)] as [string, string]);
  return <ScoringWorkspace clubs={clubs} selectedClubId={selectedId} applicants={applicants} seenPairs={seenPairs} setupError={Boolean(ratingsResult.error || matchupsResult.error)} />;
}

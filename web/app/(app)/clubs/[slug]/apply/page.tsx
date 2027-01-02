import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getClubCycles, getClubIndex } from "@/lib/data/clubs";
import { getViewer } from "@/lib/data/user";
import { getRecruitmentStatus } from "@/lib/recruitment";
import { ApplicationForm } from "./application-form";

export default async function ClubApplyPage({ params }: PageProps<"/clubs/[slug]/apply">) {
  const { slug } = await params;
  const index = await getClubIndex();
  const club = index.ok ? index.clubs.find((item) => item.slug === slug) : null;
  if (!club) notFound();
  const recruitment = getRecruitmentStatus(await getClubCycles(club.id), new Date(), club.applicationsOpenOverride ?? null);
  if (recruitment.kind !== "open_now") {
    return <div className="mx-auto max-w-2xl py-12"><p className="eyebrow">{club.name}</p><h1 className="h1 mt-2">Applications not open</h1><p className="mt-3 text-ink-3">{recruitment.kind === "opens_soon" ? recruitment.label : "This club is not currently accepting applications on Quad."}</p><Link href={`/clubs/${slug}`} className="mt-5 inline-flex font-semibold text-ink">Back to club</Link></div>;
  }
  const viewer = await getViewer();
  if (!viewer) redirect(`/login?next=${encodeURIComponent(`/clubs/${slug}/apply`)}`);
  const supabase = await createClient();
  if (!supabase) redirect("/login");

  const [{ data: promptRows }, { data: applicationRows }, { data: tracks }, { data: documents }, { data: previousApps }] = await Promise.all([
    supabase.from("club_application_prompts").select("*").eq("club_id", club.id).order("sort_order"),
    supabase.from("club_applications").select("*").eq("club_id", club.id).eq("user_id", viewer.userId).limit(1),
    supabase.from("club_recruitment_tracks").select("id, name").eq("club_id", club.id).eq("published", true).order("name"),
    supabase.from("student_resume_documents").select("id, name, is_default").eq("user_id", viewer.userId).order("created_at", { ascending: false }),
    supabase.from("club_applications").select("id").eq("user_id", viewer.userId).eq("status", "submitted").order("created_at", { ascending: false }).limit(30),
  ]);
  const application = applicationRows?.[0] ?? null;
  if (!promptRows?.length) {
    return <div className="mx-auto max-w-2xl py-12"><h1 className="h1">Applications aren’t open here yet</h1><p className="mt-3 text-ink-3">{club.name} hasn’t added application questions.</p></div>;
  }
  if (application?.status === "submitted") {
    const withdrawn = application.review_status === "withdrawn";
    const statusLabel = ({ applied: "Application received", coffee_chat: "Coffee chat", interview: "Interview", accepted: "Accepted", waitlisted: "Waitlisted", rejected: "Not selected", withdrawn: "Withdrawn" } as Record<string, string>)[String(application.review_status)] ?? "Application received";
    return <div className="mx-auto max-w-2xl py-12"><p className="eyebrow">{club.name}</p><h1 className="h1 mt-2">{withdrawn ? "Application withdrawn" : "Application submitted"}</h1><p className="mt-3 text-ink-3">{withdrawn ? "You withdrew this application. It is marked as withdrawn in your tracker." : <>The club’s latest update is <strong className="text-ink">{statusLabel}</strong>. Your tracker shows the same status.</>}</p><Link href="/tracker" className="mt-5 inline-flex h-10 items-center rounded-sm bg-blue-700 px-4 text-[14px] font-semibold text-white hover:bg-blue-800">Open tracker</Link></div>;
  }
  const [{ data: answerRows }, { data: fileRows }] = application ? await Promise.all([
    supabase.from("club_application_answers").select("prompt_id, answer").eq("application_id", application.id),
    supabase.from("club_application_files").select("file_name").eq("application_id", application.id).limit(1),
  ]) : [{ data: [] }, { data: [] }];
  const previousIds = (previousApps ?? []).map((row) => String(row.id));
  const { data: previousAnswers } = previousIds.length ? await supabase.from("club_application_answers").select("id, answer, club_application_prompts(prompt)").in("application_id", previousIds).limit(100) : { data: [] };
  return <ApplicationForm club={club} prompts={(promptRows ?? []).map((row) => ({ id: String(row.id), prompt: String(row.prompt), trackId: row.track_id ? String(row.track_id) : null, required: Boolean(row.required), instructions: row.instructions ?? null, maxWords: row.max_words ? Number(row.max_words) : null }))}
    tracks={(tracks ?? []).map((row) => ({ id: String(row.id), name: String(row.name) }))}
    initialTracks={(application?.track_ids ?? []).map(String)} initialLinks={(application?.portfolio_urls ?? []).map(String)}
    documents={(documents ?? []).map((row) => ({ id: String(row.id), name: String(row.name), isDefault: Boolean(row.is_default) }))}
    previousAnswers={(previousAnswers ?? []).map((row) => ({ id: String(row.id), prompt: String((row.club_application_prompts as unknown as { prompt?: string } | null)?.prompt ?? "Previous question"), answer: String(row.answer) }))}
    initialAnswers={Object.fromEntries((answerRows ?? []).map((row) => [String(row.prompt_id), String(row.answer)]))} resumeName={fileRows?.[0]?.file_name ?? null} />;
}

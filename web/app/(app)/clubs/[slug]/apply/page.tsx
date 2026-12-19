import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getClubIndex } from "@/lib/data/clubs";
import { getViewer } from "@/lib/data/user";
import { ApplicationForm } from "./application-form";

export default async function ClubApplyPage({ params }: PageProps<"/clubs/[slug]/apply">) {
  const { slug } = await params;
  const index = await getClubIndex();
  const club = index.ok ? index.clubs.find((item) => item.slug === slug) : null;
  if (!club) notFound();
  const viewer = await getViewer();
  if (!viewer) redirect(`/login?next=${encodeURIComponent(`/clubs/${slug}/apply`)}`);
  const supabase = await createClient();
  if (!supabase) redirect("/login");

  const [{ data: promptRows }, { data: applicationRows }] = await Promise.all([
    supabase.from("club_application_prompts").select("id, prompt, required, max_words, instructions").eq("club_id", club.id).order("sort_order"),
    supabase.from("club_applications").select("id, status, review_status").eq("club_id", club.id).eq("user_id", viewer.userId).limit(1),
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
  return <ApplicationForm club={club} prompts={(promptRows ?? []).map((row) => ({ id: String(row.id), prompt: String(row.prompt), required: Boolean(row.required), instructions: row.instructions ?? null, maxWords: row.max_words ? Number(row.max_words) : null }))} initialAnswers={Object.fromEntries((answerRows ?? []).map((row) => [String(row.prompt_id), String(row.answer)]))} resumeName={fileRows?.[0]?.file_name ?? null} />;
}

import { redirect } from "next/navigation";
import { getClubPortalSession } from "@/lib/data/club-portal";
import { QuestionManager } from "./question-manager";

export default async function ClubQuestionsPage({ searchParams }: PageProps<"/club/applications/questions">) {
  const { clubId } = await searchParams;
  const portal = await getClubPortalSession();
  if (!portal) redirect(`/club-login?next=${encodeURIComponent("/club/applications")}`);
  const { supabase, user, clubIds } = portal;
  const id = String(clubId ?? "");
  if (!clubIds.includes(id)) redirect("/for-you");
  const [{ data: club }, { data: prompts }] = await Promise.all([
    supabase.from("clubs").select("id, name").eq("id", id).maybeSingle(),
    supabase.from("club_application_prompts").select("id, prompt, required, max_words, instructions, sort_order").eq("club_id", id).order("sort_order"),
  ]);
  if (!club) redirect("/club/applications");
  return <main className="mx-auto max-w-3xl py-8"><p className="eyebrow">CLUB PORTAL · APPLICATION QUESTIONS</p><h1 className="h1 mt-2">{club.name}</h1><p className="mt-2 text-ink-3">Add questions to the application applicants see. Existing submissions stay attached to their original questions.</p><QuestionManager clubId={String(club.id)} prompts={(prompts ?? []).map((p) => ({ id: String(p.id), prompt: String(p.prompt), required: Boolean(p.required), instructions: p.instructions ?? "", maxWords: p.max_words ? Number(p.max_words) : null }))} /></main>;
}

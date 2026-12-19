import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { QuestionManager } from "./question-manager";

export default async function ClubQuestionsPage({ searchParams }: PageProps<"/club/applications/questions">) {
  const { clubId } = await searchParams;
  const supabase = await createClient();
  if (!supabase) redirect("/login");
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent("/club/applications")}`);
  const id = String(clubId ?? "");
  const { data: assignment } = await supabase.from("club_admins").select("club_id").eq("club_id", id).eq("user_id", user.id).maybeSingle();
  const { data: role } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (!assignment && role?.role !== "admin") redirect("/club/applications");
  const [{ data: club }, { data: prompts }] = await Promise.all([
    supabase.from("clubs").select("id, name").eq("id", id).maybeSingle(),
    supabase.from("club_application_prompts").select("id, prompt, required, max_words, instructions, document_label, sort_order").eq("club_id", id).order("sort_order"),
  ]);
  if (!club) redirect("/club/applications");
  return <main className="mx-auto max-w-3xl py-8"><p className="eyebrow">CLUB PORTAL · APPLICATION QUESTIONS</p><h1 className="h1 mt-2">{club.name}</h1><p className="mt-2 text-ink-3">Add questions to the application applicants see. Existing submissions stay attached to their original questions.</p><QuestionManager clubId={String(club.id)} prompts={(prompts ?? []).map((p) => ({ id: String(p.id), prompt: String(p.prompt), required: Boolean(p.required), instructions: p.instructions ?? "", documentLabel: p.document_label ?? "", maxWords: p.max_words ? Number(p.max_words) : null }))} /></main>;
}

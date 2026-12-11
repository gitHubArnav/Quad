import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ButtonLink } from "@/components/ui/Button";

export default async function ClubApplicationsPage() {
  const supabase = await createClient();
  if (!supabase) redirect("/login");
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent("/club/applications")}`);
  const { data: assignments } = await supabase.from("club_admins").select("club_id").eq("user_id", user.id);
  const ids = [...new Set((assignments ?? []).map((row) => String(row.club_id)))];
  if (!ids.length) return <main className="mx-auto max-w-3xl py-12"><p className="eyebrow">CLUB PORTAL</p><h1 className="h1 mt-2">Applications</h1><p className="mt-3 text-ink-3">No club has been assigned to this account yet. Ask a Quad admin to invite you.</p></main>;
  const [{ data: clubs }, { data: apps }] = await Promise.all([
    supabase.from("clubs").select("id, name").in("id", ids).order("name"),
    supabase.from("club_applications").select("club_id, status").in("club_id", ids).eq("status", "submitted"),
  ]);
  const counts = new Map<string, number>();
  for (const app of apps ?? []) counts.set(String(app.club_id), (counts.get(String(app.club_id)) ?? 0) + 1);
  return <main className="mx-auto max-w-3xl py-8"><p className="eyebrow">CLUB PORTAL</p><h1 className="h1 mt-2">Applications</h1><p className="mt-2 text-ink-3">Review submissions for the clubs assigned to your account.</p><div className="mt-6 grid gap-3">{(clubs ?? []).map((club) => <section key={club.id} className="flex flex-wrap items-center justify-between gap-4 rounded-md border border-rule bg-surface p-5"><div><h2 className="h3">{club.name}</h2><p className="meta mt-1 text-ink-3">{counts.get(String(club.id)) ?? 0} submitted</p></div><div className="flex flex-wrap gap-2"><Link href={`/club/applications/questions?clubId=${encodeURIComponent(String(club.id))}`} className="inline-flex h-9 items-center rounded-sm border border-rule-strong bg-surface px-3.5 text-[14px] font-medium">Manage questions</Link><ButtonLink href={`/api/club-applications/export?clubId=${encodeURIComponent(String(club.id))}`} variant="primary">Download applicant sheet</ButtonLink></div></section>)}</div></main>;
}

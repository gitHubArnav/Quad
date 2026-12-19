import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ButtonLink } from "@/components/ui/Button";
import { ApplicationDecisionForm } from "./decision-form";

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
    supabase.from("club_applications").select("id, club_id, user_id, status, review_status, created_at").in("club_id", ids).eq("status", "submitted").order("created_at", { ascending: false }),
  ]);
  const applicantIds = [...new Set((apps ?? []).map((app) => String(app.user_id)))];
  const { data: profiles } = applicantIds.length
    ? await supabase.from("profiles").select("id, display_name, email").in("id", applicantIds)
    : { data: [] };
  const profileById = new Map((profiles ?? []).map((profile) => [String(profile.id), profile]));
  return (
    <main className="mx-auto max-w-5xl px-4 py-8 md:px-8">
      <p className="eyebrow">CLUB PORTAL</p>
      <h1 className="h1 mt-2">Applications</h1>
      <p className="mt-2 text-ink-3">Review submissions and update a decision. Applicants’ trackers update automatically when you change their stage.</p>
      <div className="mt-6 grid gap-5">
        {(clubs ?? []).map((club) => {
          const clubApps = (apps ?? []).filter((app) => String(app.club_id) === String(club.id));
          return (
            <section key={club.id} className="rounded-md border border-rule bg-surface p-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div><h2 className="h3">{club.name}</h2><p className="meta mt-1 text-ink-3">{clubApps.length} submitted</p></div>
                <div className="flex flex-wrap gap-2">
                  <Link href={`/club/applications/questions?clubId=${encodeURIComponent(String(club.id))}`} className="inline-flex h-9 items-center rounded-sm border border-rule-strong bg-surface px-3.5 text-[14px] font-medium">Manage questions</Link>
                  <ButtonLink href={`/api/club-applications/export?clubId=${encodeURIComponent(String(club.id))}`} variant="primary">Download applicant sheet</ButtonLink>
                </div>
              </div>
              {clubApps.length ? (
                <div className="mt-5 divide-y divide-rule border-t border-rule">
                  {clubApps.map((app) => {
                    const profile = profileById.get(String(app.user_id));
                    return (
                      <article key={app.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
                        <div className="min-w-0"><h3 className="truncate font-semibold text-ink">{profile?.display_name || "Applicant"}</h3><p className="meta mt-1 truncate text-ink-3">{profile?.email ?? "Email unavailable"} · Submitted {new Date(app.created_at).toLocaleDateString()}</p></div>
                        {app.review_status === "withdrawn" ? <span className="rounded-full bg-surface-sunken px-3 py-1 text-[13px] font-semibold text-ink-3">Withdrawn</span> : <ApplicationDecisionForm applicationId={String(app.id)} applicantName={profile?.display_name || "applicant"} initialValue={String(app.review_status ?? "applied")} />}
                      </article>
                    );
                  })}
                </div>
              ) : <p className="mt-5 border-t border-rule pt-4 text-[14px] text-ink-3">No applications submitted yet.</p>}
            </section>
          );
        })}
      </div>
    </main>
  );
}

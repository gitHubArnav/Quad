import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, CheckCircle2, Clock3, FileText, Search, type LucideIcon } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { createClient } from "@/lib/supabase/server";
import { getClubIndex } from "@/lib/data/clubs";

export const metadata: Metadata = { title: "Applicant Portal" };

type ApplicationRow = { id: string; club_id: string; status: string; review_status: string; created_at: string };
type TrackerRow = { club_id: string; status: string; result_outcome: string | null };

export default async function ApplicantPortalPage({ searchParams }: PageProps<"/applications">) {
  const [{ q: rawQuery }, supabase, directory] = await Promise.all([
    searchParams,
    createClient(),
    getClubIndex(),
  ]);
  if (!supabase) redirect("/login?next=%2Fapplications");
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=%2Fapplications");

  const [applicationResult, promptResult, trackerResult] = await Promise.all([
    supabase.from("club_applications").select("id, club_id, status, review_status, created_at").eq("user_id", user.id).order("created_at", { ascending: false }),
    supabase.from("club_application_prompts").select("club_id"),
    supabase.from("tracker_entries").select("club_id, status, result_outcome").eq("user_id", user.id).eq("pipeline", "application"),
  ]);
  const applications = (applicationResult.data ?? []) as ApplicationRow[];
  const trackedClubs = (trackerResult.data ?? []) as TrackerRow[];
  const promptCounts = new Map<string, number>();
  for (const row of promptResult.data ?? []) {
    const id = String(row.club_id);
    promptCounts.set(id, (promptCounts.get(id) ?? 0) + 1);
  }
  const clubs = directory.ok ? directory.clubs : [];
  const clubsById = new Map(clubs.map((club) => [club.id, club]));
  const appByClub = new Map<string, ApplicationRow>();
  for (const application of applications) {
    if (!appByClub.has(application.club_id)) appByClub.set(application.club_id, application);
  }
  const query = String(rawQuery ?? "").trim().toLocaleLowerCase();
  const available = clubs
    .filter((club) => (promptCounts.get(club.id) ?? 0) > 0)
    .filter((club) => !query || `${club.name} ${club.category} ${club.tags.join(" ")}`.toLocaleLowerCase().includes(query))
    .sort((a, b) => a.name.localeCompare(b.name));
  const drafts = applications.filter((application) => application.status === "draft").length;
  const submitted = applications.filter((application) => application.status === "submitted").length;
  const portalUnavailable = Boolean(applicationResult.error || promptResult.error || trackerResult.error || !directory.ok);

  return (
    <div
      role="region"
      aria-label="Applicant Portal"
      tabIndex={0}
      className="mx-auto min-h-[calc(100dvh-7rem)] max-h-[calc(100dvh-7rem)] max-w-6xl overflow-y-auto overscroll-y-contain px-4 py-8 focus-visible:outline-offset-[-2px] md:min-h-[calc(100dvh-3.5rem)] md:max-h-[calc(100dvh-3.5rem)] md:px-8 xl:px-10"
    >
      <header className="flex flex-wrap items-end justify-between gap-5 border-b border-rule pb-6">
        <div className="max-w-2xl">
          <p className="eyebrow">QUAD · APPLICATION CENTER</p>
          <h1 className="h1 mt-2" tabIndex={-1}>Applicant Portal</h1>
          <p className="mt-2 text-[15px] leading-6 text-ink-3">Build and manage your club applications in one place. Save drafts, answer each club’s prompts, and attach a PDF resume.</p>
        </div>
        <ButtonLink href="#browse-clubs" variant="primary" icon={<ArrowRight size={16} aria-hidden="true" />}>Find an application</ButtonLink>
      </header>

      <div className="mt-8 grid gap-6 lg:grid-cols-[190px_minmax(0,1fr)] lg:gap-8">
        <aside className="lg:sticky lg:top-4 lg:self-start">
          <div className="rounded-md border border-rule bg-surface p-3">
            <p className="eyebrow px-2 py-1">APPLICATION MENU</p>
            <nav aria-label="Application sections" className="mt-1 flex gap-1 overflow-x-auto lg:flex-col">
              {[
                ["portal-overview", "Overview"],
                ["tracked-clubs", "Tracked clubs"],
                ["my-applications", "My applications"],
                ["browse-clubs", "Find applications"],
              ].map(([id, label]) => (
                <a key={id} href={`#${id}`} className="shrink-0 rounded-sm px-2 py-2 text-[14px] font-medium text-ink-2 hover:bg-hover-tint hover:text-ink">{label}</a>
              ))}
            </nav>
          </div>
          <div className="mt-3 hidden rounded-md border border-rule bg-surface p-4 lg:block">
            <p className="eyebrow">YOUR PROGRESS</p>
            <p className="mt-2 text-[14px] font-semibold text-ink">{drafts} in progress · {submitted} submitted</p>
            <p className="mt-1 text-[13px] leading-5 text-ink-3">Open a draft anytime. Clubs update your tracker after reviewing a submitted application.</p>
          </div>
        </aside>

        <div className="min-w-0">
      <section id="portal-overview" aria-label="Application overview" className="grid scroll-mt-4 overflow-hidden rounded-md border border-rule bg-surface sm:grid-cols-3">
        <Overview icon={FileText} label="In progress" value={drafts} detail="Drafts you can continue" />
        <Overview icon={CheckCircle2} label="Submitted" value={submitted} detail="Applications sent to clubs" />
        <Overview icon={Clock3} label="Available" value={available.length} detail="Clubs with a published form" />
      </section>

      <section id="tracked-clubs" className="mt-10 scroll-mt-20">
        <div><p className="eyebrow">FROM YOUR TRACKER</p><h2 className="h2 mt-1">Tracked application clubs</h2><p className="mt-2 text-[14px] text-ink-3">Application clubs you track in Quad show up here automatically. Their stage changes when the club updates your application.</p></div>
        {trackedClubs.length ? (
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {trackedClubs.map((tracked) => {
              const club = clubsById.get(tracked.club_id);
              if (!club) return null;
              const application = appByClub.get(tracked.club_id);
              const hasForm = (promptCounts.get(tracked.club_id) ?? 0) > 0;
              const isSubmitted = application?.status === "submitted";
              const statusText = isSubmitted ? decisionLabel(application.review_status) : application ? "Draft in progress" : "Not submitted";
              const href = hasForm ? `/clubs/${club.slug}/apply` : `/clubs/${club.slug}`;
              const actionText = hasForm ? (isSubmitted ? "View application" : application ? "Continue application" : "Start application") : "View club";
              return (
                <article key={tracked.club_id} className="flex flex-wrap items-center justify-between gap-4 rounded-md border border-rule bg-surface p-5">
                  <div className="min-w-0"><p className="eyebrow">{club.category}</p><h3 className="mt-1 truncate text-[17px] font-semibold text-ink">{club.name}</h3><p className="meta mt-1 text-ink-3">{statusText}</p></div>
                  <ButtonLink href={href} variant={isSubmitted ? "secondary" : "primary"}>{actionText}</ButtonLink>
                  {!hasForm && <p className="w-full text-[13px] text-ink-3">This club hasn’t published application questions in Quad yet.</p>}
                </article>
              );
            })}
          </div>
        ) : (
          <p className="mt-4 rounded-md border border-rule bg-surface p-5 text-[14px] text-ink-3">Track an application club and it will appear here automatically.</p>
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
              return (
                <article key={application.id} className="flex min-h-36 flex-col justify-between rounded-md border border-rule bg-surface p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0"><p className="eyebrow">{club.category}</p><h3 className="mt-1 truncate text-[18px] font-semibold text-ink">{club.name}</h3><p className="meta mt-1 text-ink-3">{promptCounts.get(club.id) ?? 0} essay prompts</p></div>
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-[12px] font-semibold ${isSubmitted ? "bg-green-50 text-green-800" : "bg-blue-50 text-blue-800"}`}>{isSubmitted ? decisionLabel(application.review_status) : "Draft"}</span>
                  </div>
                  <div className="mt-5 flex items-center justify-between gap-3">
                    <p className="meta text-ink-3">{isSubmitted ? "The club’s latest decision is reflected in your tracker." : "Pick up where you left off."}</p>
                    <Link href={`/clubs/${club.slug}/apply`} className="shrink-0 text-[14px] font-semibold text-blue-700 hover:underline">{isSubmitted ? "View" : "Continue"} <span aria-hidden="true">→</span></Link>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="mt-4 rounded-md border border-rule bg-surface p-6 md:p-8">
            <h3 className="text-[18px] font-semibold text-ink">Your application list is ready</h3>
            <p className="mt-2 max-w-xl text-[14px] leading-6 text-ink-3">Start with a club below. Your drafts and submitted applications will appear here so you can return to them anytime.</p>
            <Link href="#browse-clubs" className="mt-4 inline-flex items-center gap-2 text-[14px] font-semibold text-blue-700 hover:underline">Browse open applications <ArrowRight size={15} aria-hidden="true" /></Link>
          </div>
        )}
      </section>

      <section id="browse-clubs" className="mt-12 scroll-mt-20">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div><p className="eyebrow">START SOMETHING</p><h2 className="h2 mt-1">Browse club applications</h2><p className="mt-2 text-[14px] text-ink-3">Each application has its own questions, essay prompts, and optional resume upload.</p></div>
          <form action="/applications#browse-clubs" className="flex h-10 w-full max-w-sm items-center gap-2 rounded-sm border border-rule bg-surface px-3">
            <Search size={16} className="shrink-0 text-ink-3" aria-hidden="true" />
            <input name="q" defaultValue={rawQuery ?? ""} placeholder="Search clubs" aria-label="Search club applications" className="min-w-0 flex-1 bg-transparent text-[14px] outline-none placeholder:text-ink-4" />
            <button type="submit" className="text-[13px] font-semibold text-blue-700">Search</button>
          </form>
        </div>

        {portalUnavailable ? (
          <div className="mt-5 rounded-md border border-rule bg-surface p-6"><h3 className="font-semibold text-ink">Applications are loading</h3><p className="mt-2 text-[14px] leading-6 text-ink-3">The application directory is temporarily unavailable. Try again in a moment, or browse clubs in Explore.</p><Link href="/explore" className="mt-3 inline-block text-[14px] font-semibold text-blue-700 hover:underline">Explore clubs</Link></div>
        ) : available.length ? (
          <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {available.map((club) => {
              const application = appByClub.get(club.id);
              const isSubmitted = application?.status === "submitted";
              return (
                <article key={club.id} className="flex min-h-44 flex-col justify-between rounded-md border border-rule bg-surface p-5">
                  <div><p className="eyebrow">{club.category}</p><h3 className="mt-1 text-[17px] font-semibold leading-6 text-ink">{club.name}</h3><p className="meta mt-2 text-ink-3">{promptCounts.get(club.id)} essay prompts · PDF resume supported</p></div>
                  <div className="mt-5 flex items-center justify-between gap-3">
                    <span className="meta text-ink-3">{isSubmitted ? decisionLabel(application.review_status) : application ? "Draft saved" : "Ready to start"}</span>
                    <ButtonLink href={`/clubs/${club.slug}/apply`} variant={isSubmitted ? "secondary" : "primary"}>{isSubmitted ? "View" : application ? "Continue" : "Start application"}</ButtonLink>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="mt-5 rounded-md border border-dashed border-rule-strong bg-surface-sunken p-8 text-center">
            <h3 className="font-semibold text-ink">No matching applications yet</h3>
            <p className="mt-2 text-[14px] leading-6 text-ink-3">Try another search, or explore clubs and check back when they publish application prompts.</p>
            <ButtonLink href="/explore" variant="secondary" className="mt-4">Explore clubs</ButtonLink>
          </div>
        )}
      </section>
        </div>
      </div>
    </div>
  );
}

function decisionLabel(status: string) {
  return ({ applied: "Submitted", coffee_chat: "Coffee chat", interview: "Interview", accepted: "Accepted", waitlisted: "Waitlisted", rejected: "Not selected" } as Record<string, string>)[status] ?? "Submitted";
}

function Overview({ icon: Icon, label, value, detail }: { icon: LucideIcon; label: string; value: number; detail: string }) {
  return <div className="flex items-center gap-4 border-b border-rule p-5 last:border-b-0 sm:border-b-0 sm:border-r sm:last:border-r-0"><span className="flex size-10 shrink-0 items-center justify-center rounded-sm bg-surface-sunken text-blue-700"><Icon size={18} strokeWidth={1.75} aria-hidden="true" /></span><div><p className="meta text-ink-3">{label}</p><p className="text-[23px] font-semibold leading-7 text-ink">{value}</p><p className="meta text-ink-3">{detail}</p></div></div>;
}

import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getClubIndex, getUpcomingPublicEvents } from "@/lib/data/clubs";
import { getViewer } from "@/lib/data/user";
import { LegacyHashRedirect } from "./legacy-hash-redirect";
import { LivePreview } from "./live-preview";
import { PublicEventRow } from "./public-event-row";
import { LandingTour } from "./landing-tour";

async function SessionRedirect() {
  const viewer = await getViewer();
  if (viewer) redirect(viewer.profile?.onboardingCompletedAt ? "/for-you" : "/onboarding");
  return <LegacyHashRedirect signedIn={false} />;
}

async function Preview() {
  const res = await getClubIndex();
  return <LivePreview clubs={res.ok ? res.clubs : null} />;
}

async function ComingUp() {
  const events = await getUpcomingPublicEvents(6);
  if (events.length < 3) return null;
  return (
    <section aria-labelledby="coming-up" className="landing-events">
      <div className="landing-events-heading"><p className="landing-kicker">On the calendar</p><h2 id="coming-up">Coming up at UCLA</h2><a href="/explore">Explore clubs <span aria-hidden="true">→</span></a></div>
      <div className="landing-event-list">{events.map((event) => <PublicEventRow key={event.id} event={event} />)}</div>
    </section>
  );
}

export default function LandingPage() {
  return (
    <>
      <Suspense fallback={null}><SessionRedirect /></Suspense>
      <div className="landing-wrap">
        <section className="landing-hero" aria-labelledby="landing-title">
          <div className="landing-hero-copy">
            <p className="landing-kicker">A better way to find your next club</p>
            <h1 id="landing-title">Your next club is <span className="landing-headline-pair">already <em>recruiting.</em></span></h1>
            <p className="landing-lede">Your clubs in one place, with recruitment dates, your applications, and a calendar that keeps itself up to date.</p>
            <div className="landing-actions">
              <a className="landing-pill landing-pill-primary" href="/login">Sign in</a>
              <a className="landing-pill landing-pill-secondary" href="/explore">Browse clubs</a>
            </div>
          </div>
          <div className="landing-preview-wrap"><Suspense fallback={<div className="landing-preview-fallback" aria-label="Loading club directory"><span /><span /><span /></div>}><Preview /></Suspense></div>
          <div className="landing-hero-dashboard"><LandingTour mode="hero" /></div>
          <a className="landing-scroll-cue" href="#tour-explore" aria-label="Scroll to see how Quad works"><span />Scroll to explore</a>
        </section>
        <LandingTour mode="story" />
        <section aria-labelledby="new-in-quad" className="mx-auto w-full max-w-6xl px-6 py-16 md:px-10">
          <p className="landing-kicker">One workspace for recruiting</p>
          <h2 id="new-in-quad" className="mt-2 text-3xl font-bold tracking-tight text-ink">Everything clubs and applicants need.</h2>
          <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["Applications by role", "Apply to multiple club tracks in one application, with questions tailored to each role."],
              ["Resume versions and links", "Keep uploaded PDF or DOCX resumes and portfolio links ready for each application."],
              ["Coffee chats and interviews", "Clubs can assign a time or offer bookable slots. Applicants see their schedule and meeting details."],
              ["Private club reviews", "Officer notes, rubric ratings, and pairwise comparisons help teams review applicants together."],
            ].map(([title, body]) => <article key={title} className="rounded-md border border-rule bg-surface p-5">
              <h3 className="text-base font-bold text-ink">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-ink-2">{body}</p>
            </article>)}
          </div>
        </section>
        <section className="landing-club-section" aria-labelledby="for-clubs"><div className="landing-story-copy"><p className="landing-kicker">For clubs and organizations</p><h2 id="for-clubs">If you are a club.</h2><p>Manage your club applications and access your applicant workspace on Quad.</p></div><a href="/club-login" className="landing-pill landing-pill-secondary">Club sign in <span aria-hidden="true">→</span></a></section>
        <Suspense fallback={null}><ComingUp /></Suspense>
        <section className="landing-close" aria-labelledby="landing-close-title"><p className="landing-kicker">Your next step starts here</p><h2 id="landing-close-title">Stop juggling spreadsheets.<br/>Start applying.</h2><div className="landing-actions"><a className="landing-pill landing-pill-primary" href="/login">Sign in</a><a className="landing-pill landing-pill-inverse" href="/explore">Browse clubs</a></div></section>
      </div>
    </>
  );
}

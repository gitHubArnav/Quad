import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Compass, Heart, ListChecks } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Bits";
import { getClubIndex, getUpcomingPublicEvents } from "@/lib/data/clubs";
import { getViewer } from "@/lib/data/user";
import { LegacyHashRedirect } from "./legacy-hash-redirect";
import { LivePreview } from "./live-preview";
import { PublicEventRow } from "./public-event-row";

/** Signed-in visitors go to For You (or onboarding). Rendered inside Suspense. */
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
    <section aria-labelledby="coming-up" className="border-t border-rule pt-8">
      <h2 id="coming-up" className="h2 mb-3">
        Coming up at UCLA
      </h2>
      <div className="ledger">
        {events.map((e) => (
          <PublicEventRow key={e.id} event={e} />
        ))}
      </div>
    </section>
  );
}

function PreviewSkeleton() {
  return (
    <div className="rounded-lg border border-rule bg-surface p-4">
      <Skeleton className="h-10 w-full" />
      <div className="mt-3 grid gap-2">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-[52px] w-full" />
        ))}
      </div>
    </div>
  );
}

export default function LandingPage() {
  return (
    <div className="mx-auto max-w-[1200px] px-4 md:px-6 lg:px-8">
      <Suspense fallback={null}>
        <SessionRedirect />
      </Suspense>
      <section className="grid gap-8 pb-10 pt-8 md:pt-14 lg:grid-cols-12 lg:items-center lg:gap-12 lg:pt-16">
        <div className="lg:col-span-7">
          <h1 className="display-xl mt-4 max-w-[12ch] text-ink">
            Your next club is already recruiting.
          </h1>
          <p className="mt-5 max-w-[52ch] text-[15px] leading-[23px] text-ink-2">
            Every UCLA club in one place, with recruitment dates, your applications, and a calendar that keeps itself up to date.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <ButtonLink href="/login" variant="primary" size="lg" className="landing-primary-cta">
              Sign in
            </ButtonLink>
            <ButtonLink href="/explore" variant="ghost" size="lg" className="landing-secondary-cta">
              Browse clubs
            </ButtonLink>
          </div>
        </div>
        <div className="lg:col-span-5">
          <Suspense fallback={<PreviewSkeleton />}>
            <Preview />
          </Suspense>
        </div>
      </section>

      <section aria-labelledby="how" className="border-t border-rule pb-10 pt-8">
        <h2 id="how" className="sr-only">
          How Quad works
        </h2>
        <ol className="grid gap-3 md:grid-cols-3">
          {[
            { n: "01", title: "Choose your interests", line: "Major, interests, and how much time you have. About a minute.", Icon: Heart },
            { n: "02", title: "Get matched", line: "See clubs that fit your major, interests, and weekly time commitment.", Icon: Compass },
            { n: "03", title: "Track every application", line: "Deadlines, coffee chats, and interviews in one tracker, synced to Google Calendar.", Icon: ListChecks },
          ].map(({ n, title, line, Icon }) => (
            <li key={n} className="rounded-md border border-rule bg-surface p-5">
              <span className="landing-step-icon" aria-hidden="true"><Icon size={18} strokeWidth={1.8} /></span>
              <span className="meta mt-4 block text-ink-3">{n}</span>
              <h3 className="h2 mt-1 text-ink">{title}</h3>
              <p className="mt-1 text-[14px] leading-5 text-ink-2">{line}</p>
            </li>
          ))}
        </ol>
      </section>

      <Suspense fallback={null}>
        <div className="pb-10">
          <ComingUp />
        </div>
      </Suspense>
    </div>
  );
}

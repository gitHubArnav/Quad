import { redirect } from "next/navigation";
import { Suspense } from "react";
import { UclaMark } from "@/components/brand/QuadMark";
import { ButtonLink } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Bits";
import { getClubIndex, getUpcomingPublicEvents } from "@/lib/data/clubs";
import { getViewer } from "@/lib/data/user";
import { env } from "@/lib/env";
import { LegacyHashRedirect } from "./legacy-hash-redirect";
import { LivePreview } from "./live-preview";
import { PublicEventRow } from "./public-event-row";

/** Signed-in visitors go to For You (or onboarding). Rendered inside Suspense. */
async function SessionRedirect() {
  const viewer = await getViewer();
  if (viewer) redirect(viewer.profile?.onboardingCompletedAt ? "/for-you" : "/onboarding");
  return <LegacyHashRedirect signedIn={false} />;
}

async function ClubCount() {
  const res = await getClubIndex();
  if (!res.ok || res.clubs.length === 0) return null;
  return <p className="meta mt-4 text-ink-3">{res.clubs.length} clubs listed</p>;
}

async function Preview() {
  const res = await getClubIndex();
  return <LivePreview clubs={res.ok ? res.clubs : null} />;
}

async function ComingUp() {
  const events = await getUpcomingPublicEvents(6);
  if (events.length < 3) return null;
  return (
    <section aria-labelledby="coming-up" className="border-t border-rule pt-12">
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
      <section className="grid gap-10 pb-16 pt-10 md:pt-20 lg:grid-cols-12 lg:items-center lg:gap-12 lg:pt-24">
        <div className="lg:col-span-7">
          <p className="eyebrow flex items-center gap-1.5 text-ink-3">
            FOR {env.uclaMarkEnabled ? <UclaMark height={14} /> : "UCLA"} STUDENTS
          </p>
          <h1 className="display-xl mt-4 text-ink">
            Find your people.
            <br />
            <span className="italic" style={{ fontWeight: 400 }}>
              Find your place.
            </span>
          </h1>
          <p className="mt-5 max-w-[52ch] text-[15px] leading-[23px] text-ink-2">
            Every UCLA club in one place, with recruitment dates, your applications and a calendar that keeps itself up to date.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <ButtonLink href="/login" variant="primary" size="lg">
              Sign in
            </ButtonLink>
            <ButtonLink href="/explore" variant="ghost" size="lg">
              Browse clubs
            </ButtonLink>
          </div>
          <Suspense fallback={<p className="meta mt-4 h-4" aria-hidden="true" />}>
            <ClubCount />
          </Suspense>
        </div>
        <div className="lg:col-span-5">
          <Suspense fallback={<PreviewSkeleton />}>
            <Preview />
          </Suspense>
        </div>
      </section>

      <section aria-labelledby="how" className="border-t border-rule pb-16 pt-12">
        <h2 id="how" className="sr-only">
          How Quad works
        </h2>
        <ol className="grid md:grid-cols-3 md:divide-x md:divide-rule">
          {[
            ["01", "Tell us what you're into", "Major, interests and how much time you have. About a minute."],
            ["02", "Get clubs that fit", "Each match says why it fits you."],
            ["03", "Track every application", "Deadlines, coffee chats and interviews in one tracker, synced to Google Calendar."],
          ].map(([n, title, line], i) => (
            <li key={n} className={i > 0 ? "border-t border-rule py-6 md:border-t-0 md:px-8 md:py-0" : "pb-6 md:pb-0 md:pr-8"}>
              <span className="meta text-ink-3">{n}</span>
              <h3 className="h2 mt-2 text-ink">{title}</h3>
              <p className="mt-1 text-[14px] leading-5 text-ink-2">{line}</p>
            </li>
          ))}
        </ol>
      </section>

      <Suspense fallback={null}>
        <div className="pb-16">
          <ComingUp />
        </div>
      </Suspense>

      <section className="border-t border-rule pb-24 pt-12">
        <h2 className="display-m text-ink">Recruiting season moves fast.</h2>
        <div className="mt-6">
          <ButtonLink href="/login" variant="primary" size="lg">
            Sign in
          </ButtonLink>
        </div>
      </section>
    </div>
  );
}

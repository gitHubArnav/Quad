"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { LegacyHashRedirect } from "@/app/(public)/legacy-hash-redirect";
import { SectionHeader, SectionLink } from "@/components/quad/ClubBits";
import { FeedItem } from "@/components/quad/ClubRow";
import { EventRow } from "@/components/quad/EventRow";
import { PageHeader } from "@/components/quad/PageHeader";
import { LoadingScreen } from "@/components/quad/LoadingScreen";
import { useUserState } from "@/components/quad/UserState";
import { buttonClass } from "@/components/ui/Button";
import { ProgressBar } from "@/components/ui/Bits";
import { CountdownChip } from "@/components/ui/Status";
import { useNow } from "@/components/ui/useNow";
import { formatShortDate, greeting } from "@/lib/dates";
import { nextDeadline } from "@/lib/recruitment";
import { hasRequiredInterests } from "@/lib/taxonomy";
import type { Recommendation } from "@/lib/recommendations";
import type { CalendarItem, ClubSummary, Profile, TrackerEntry } from "@/lib/types";
import { firstNameFrom } from "@/app/onboarding/onboarding-flow";

export function profileCompletion(p: Profile): { pct: number; missing: { label: string; href: string }[] } {
  const checks: [boolean, string, string][] = [
    [Boolean(p.year), "Add your year", "/profile"],
    [p.undeclared || p.majors.length > 0, "Add your major", "/profile"],
    [hasRequiredInterests(p.interests), "Pick a Career interest", "/profile#interests"],
    [p.goals.length >= 1, "Choose what you want from clubs", "/profile#goals"],
    [Boolean(p.displayName), "Add your name", "/profile"],
  ];
  const done = checks.filter((c) => c[0]).length;
  const missing = checks.filter((c) => !c[0]).map(([, label, href]) => ({ label, href }));
  return { pct: Math.round((done / checks.length) * 100), missing };
}

function Greeting({ name }: { name: string | null }) {
  const now = useNow();
  const g = now ? greeting(now) : null;
  return (
    <span>
      {g ?? <span className="invisible">Good morning</span>}
      {name ? `, ${name}` : ""}
    </span>
  );
}

export function ForYouView({
  profile,
  email,
  recs,
  nextUp,
  applications,
  applicationSummary,
  counts,
}: {
  profile: Profile;
  email: string;
  recs: Recommendation[];
  nextUp: CalendarItem[] | null;
  applications: { entry: TrackerEntry; club: ClubSummary }[];
  applicationSummary: { drafts: number; submitted: number } | null;
  counts: { deadlinesThisWeek: number; tracked: number };
}) {
  const state = useUserState();
  const now = useNow();
  const name = firstNameFrom(profile.displayName, email);
  const visibleRecs = useMemo(() => recs
    .filter((r) => r.club.cycles.some((cycle) => cycle.opensAt || cycle.deadlineAt) && !state.dismissed.has(r.club.id) && !state.tracked.has(r.club.id))
    .sort((a, b) => b.score - a.score || (a.status.sortDate ?? "9999").localeCompare(b.status.sortDate ?? "9999"))
    .slice(0, 5), [recs, state.dismissed, state.tracked]);

  // Match meters fill once, only for the items in the very first render.
  const [animateIds] = useState(() => new Set(recs.slice(0, 8).map((r) => r.club.id)));

  const metaParts = [
    `${counts.deadlinesThisWeek} ${counts.deadlinesThisWeek === 1 ? "deadline" : "deadlines"} this week`,
    `${counts.tracked} ${counts.tracked === 1 ? "club" : "clubs"} tracked`,
  ];

  const completion = profileCompletion(profile);
  const stageCounts = new Map<string, number>();
  for (const { entry } of applications) {
    const k = entry.status === "result" ? (entry.resultOutcome ?? "result") : entry.status;
    stageCounts.set(k, (stageCounts.get(k) ?? 0) + 1);
  }
  const nearestDeadlines = [...applications]
    .map((a) => ({ ...a, deadline: now ? nextDeadline(a.club.cycles, now) : null }))
    .filter((a): a is typeof a & { deadline: string } => Boolean(a.deadline))
    .sort((a, b) => a.deadline.localeCompare(b.deadline))
    .slice(0, 3);

  const reminderTitle = (i: CalendarItem) => i.title;

  const nextUpSection = (
    <section aria-labelledby="next-up">
      <SectionHeader id="next-up" title="Next up" action={<SectionLink href="/calendar">Open calendar</SectionLink>} />
      <div className="ledger">
        {nextUp === null ? (
          <p className="px-4 py-4 text-[14px] text-ink-3">
            Couldn&apos;t load your dates.{" "}
            <button type="button" className="font-medium text-blue-700 hover:underline" onClick={() => window.location.reload()}>
              Try again
            </button>
          </p>
        ) : nextUp.length === 0 ? (
          <p className="px-4 py-4 text-[14px] text-ink-3">
            Nothing scheduled. Tracked club dates show up here.{" "}
            <Link href="/explore" className="font-medium text-blue-700 hover:underline">
              Explore clubs
            </Link>
          </p>
        ) : (
          nextUp.map((i) => (
            <EventRow
              key={i.key}
              title={i.kind === "reminder" ? reminderTitle(i) : i.title}
              type={i.kind === "reminder" ? "reminder" : i.type}
              startsAt={i.startsAt}
              endsAt={i.endsAt}
              allDay={i.allDay}
              clubName={i.clubName}
              location={i.location}
              note={i.note}
              reminder={i.kind === "reminder"}
              href={i.kind === "personal_event" || i.kind === "club_event" ? `/calendar?event=${i.key}` : i.clubSlug ? `/clubs/${i.clubSlug}` : "/calendar"}
              right={<CountdownChip date={i.startsAt} />}
            />
          ))
        )}
      </div>
    </section>
  );

  const feedSection = (
    <section aria-labelledby="for-you-feed">
      <SectionHeader id="for-you-feed" title="Recommended for you" action={<SectionLink href="/explore">Explore clubs</SectionLink>} />
      {visibleRecs.length === 0 ? (
        <div className="ledger px-4 py-4 text-[14px] text-ink-3">
          No recommended clubs have posted recruitment dates yet.{" "}
          <Link href="/explore" className="font-medium text-blue-700 hover:underline">Explore clubs</Link>
        </div>
      ) : (
        <div className="ledger">
          {visibleRecs.map((r) => (
            <FeedItem key={r.club.id} club={r.club} reasons={r.reasons} tier={r.tier} animateMeter={animateIds.has(r.club.id)} onDismiss={() => state.dismiss(r.club)} />
          ))}
        </div>
      )}
    </section>
  );

  const applicationsSection = (
    <section aria-labelledby="apps">
      <SectionHeader id="apps" title="Your applications" action={<SectionLink href="/tracker">Open tracker</SectionLink>} />
      <div className="ledger">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3 text-[14px] text-ink-2">
          <span><strong className="text-ink">Interested {stageCounts.get("interested") ?? 0}</strong></span>
          <span>Drafts {applicationSummary?.drafts ?? 0}</span>
          <span>Submitted {applicationSummary?.submitted ?? 0}</span>
          <Link href="/tracker" className="font-semibold text-blue-700 hover:underline">Open tracker →</Link>
        </div>
        {nearestDeadlines.length > 0 && (
          <div className="border-t border-rule">
            {nearestDeadlines.map(({ club, deadline, entry }) => (
              <Link key={club.id} href={`/tracker?entry=${entry.id}`} className="flex items-center justify-between gap-3 border-b border-rule px-4 py-2.5 text-[14px] last:border-b-0 hover:bg-surface-hover">
                <span className="truncate font-medium text-ink">{club.name}</span>
                <span className="shrink-0 text-ink-3">Deadline {formatShortDate(deadline)}</span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </section>
  );

  const rail = (
    <div className="grid gap-10">
      {completion.pct < 100 && (
        <section aria-labelledby="profile-panel">
          <SectionHeader id="profile-panel" title="Profile" />
          <ProgressBar value={completion.pct} label="Profile completion" />
          <p className="label mt-2 text-ink-2">Profile {completion.pct}% complete</p>
          <ul className="mt-2 grid gap-1">
            {completion.missing.slice(0, 2).map((m) => (
              <li key={m.label}>
                <Link href={m.href} className="text-[14px] font-medium text-blue-700 hover:underline">
                  {m.label}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );

  return (
    <>
      <LegacyHashRedirect signedIn />
      {!profile.onboardingCompletedAt && (
        <div className="-mx-4 -mt-8 mb-8 flex h-10 items-center justify-between gap-3 border-b border-blue-200 bg-blue-50 px-4 md:-mx-6 md:px-6 lg:-mx-8 lg:px-8 xl:-mx-10 xl:px-10">
          <p className="truncate text-[14px] text-ink-2">Finish setup to get better matches.</p>
          <Link href="/onboarding" className={buttonClass("secondary", "sm")}>
            Finish setup
          </Link>
        </div>
      )}
      <PageHeader
        title={<Greeting name={name} />}
        meta={metaParts.length ? metaParts.join(" · ") : "Nothing due this week."}
        actions={
          <Link href="/profile#interests" className={buttonClass("secondary", "sm")}>
            Edit interests
          </Link>
        }
      />
      <div className="grid min-w-0 gap-10 2xl:grid-cols-[minmax(0,1fr)_20rem] 2xl:gap-8">
        <div className="grid min-w-0 gap-10">
          {nextUpSection}
          {applicationsSection}
          <div className="2xl:hidden">{rail}</div>
          {feedSection}
        </div>
        <div className="hidden min-w-0 2xl:block">{rail}</div>
      </div>
    </>
  );
}

export function ForYouSkeleton() {
  return <LoadingScreen />;
}

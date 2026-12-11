"use client";
import { X } from "lucide-react";
import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { setPreference } from "@/app/(app)/actions/profile";
import { LegacyHashRedirect } from "@/app/(public)/legacy-hash-redirect";
import { ClubAvatar, SectionHeader, SectionLink } from "@/components/quad/ClubBits";
import { FeedItem } from "@/components/quad/ClubRow";
import { EventRow } from "@/components/quad/EventRow";
import { PageHeader } from "@/components/quad/PageHeader";
import { TrackerCard, nextAction } from "@/components/quad/TrackerCard";
import { useUserState } from "@/components/quad/UserState";
import { Button, ButtonLink, buttonClass } from "@/components/ui/Button";
import { ProgressBar, Skeleton } from "@/components/ui/Bits";
import { IconButton } from "@/components/ui/IconButton";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { CountdownChip, STAGE_COLORS, STAGE_LABELS, StatusPill } from "@/components/ui/Status";
import { EmptyState } from "@/components/ui/States";
import { useNow } from "@/components/ui/useNow";
import { greeting, relativeTime } from "@/lib/dates";
import type { Recommendation } from "@/lib/recommendations";
import type { CalendarItem, ClubSummary, Profile, Reminder, TrackerEntry } from "@/lib/types";
import { Sparkle } from "lucide-react";
import { firstNameFrom } from "@/app/onboarding/onboarding-flow";

type Mode = "recruiting" | "anytime" | "all";
const PIPELINE_ORDER = ["interested", "applied", "coffee_chat", "interview", "attended", "member", "accepted", "waitlisted", "rejected", "withdrawn"];

export function profileCompletion(p: Profile): { pct: number; missing: { label: string; href: string }[] } {
  const checks: [boolean, string, string][] = [
    [Boolean(p.year), "Add your year", "/profile"],
    [p.undeclared || p.majors.length > 0, "Add your major", "/profile"],
    [p.interests.length >= 3, "Pick 3 interests", "/profile#interests"],
    [p.goals.length >= 1, "Pick a goal", "/profile"],
    [Boolean(p.hoursBucket), "Set your weekly hours", "/profile"],
    [Boolean(p.clubTypePref), "Choose a club type", "/profile"],
    [p.availableDays.length > 0, "Pick meeting days", "/profile"],
    [Boolean(p.displayName), "Add your name", "/profile"],
  ];
  const done = checks.filter((c) => c[0]).length;
  const missing = checks.filter((c) => !c[0]).map(([, label, href]) => ({ label, href }));
  if (!p.minors.length && missing.length < 2) missing.push({ label: "Add your minor", href: "/profile" });
  return { pct: Math.round(done * 12.5), missing };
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
  reminders,
  recent,
  google,
  counts,
}: {
  profile: Profile;
  email: string;
  recs: Recommendation[];
  nextUp: CalendarItem[] | null;
  applications: { entry: TrackerEntry; club: ClubSummary }[];
  reminders: Reminder[];
  recent: ClubSummary[];
  google: { connected: boolean; lastSyncedAt: string | null; showCta: boolean };
  counts: { deadlinesThisWeek: number; interviewsSoon: number; active: number };
}) {
  const state = useUserState();
  const now = useNow();
  const name = firstNameFrom(profile.displayName, email);
  const hasRecruiting = recs.some((r) => r.status.kind === "open_now" || r.status.kind === "opens_soon");
  const [mode, setMode] = useState<Mode>(hasRecruiting ? "recruiting" : "all");
  const [shown, setShown] = useState(8);
  const [ctaHidden, setCtaHidden] = useState(false);
  const [, startTransition] = useTransition();

  const visibleRecs = useMemo(() => {
    const live = recs.filter((r) => !state.dismissed.has(r.club.id) && !state.tracked.has(r.club.id));
    if (mode === "recruiting")
      return live
        .filter((r) => r.status.kind === "open_now" || r.status.kind === "opens_soon")
        .sort((a, b) => b.score - a.score || (a.status.sortDate ?? "").localeCompare(b.status.sortDate ?? ""));
    if (mode === "anytime") return live.filter((r) => r.club.selectivity === "open" || r.status.kind === "join_anytime");
    return live;
  }, [recs, mode, state.dismissed, state.tracked]);

  // Match meters fill once, only for the items in the very first render.
  const [animateIds] = useState(() => new Set(recs.slice(0, 8).map((r) => r.club.id)));

  const metaParts = [
    counts.deadlinesThisWeek ? `${counts.deadlinesThisWeek} ${counts.deadlinesThisWeek === 1 ? "deadline" : "deadlines"} this week` : null,
    counts.interviewsSoon ? `${counts.interviewsSoon} ${counts.interviewsSoon === 1 ? "interview" : "interviews"} tomorrow` : null,
    counts.active ? `${counts.active} active ${counts.active === 1 ? "application" : "applications"}` : null,
  ].filter(Boolean);

  const completion = profileCompletion(profile);
  const remindersByEntry = new Map<string, Reminder[]>();
  for (const r of reminders) if (r.entryId) remindersByEntry.set(r.entryId, [...(remindersByEntry.get(r.entryId) ?? []), r]);

  const stageCounts = new Map<string, number>();
  for (const { entry } of applications) {
    const k = entry.status === "result" ? (entry.resultOutcome ?? "result") : entry.status;
    stageCounts.set(k, (stageCounts.get(k) ?? 0) + 1);
  }
  const totalApps = applications.length;
  const needsAction = [...applications]
    .filter((a) => a.entry.status !== "result")
    .map((a) => ({ ...a, at: nextAction(a.entry, a.club, now).countdownAt }))
    .sort((a, b) => (a.at ?? "9999").localeCompare(b.at ?? "9999"))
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
            Nothing scheduled. Save clubs and their dates show up here.{" "}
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
      <SectionHeader
        id="for-you-feed"
        title="For you"
        action={
          <SegmentedControl
            label="Recommendation filter"
            value={mode}
            onChange={(v) => {
              setMode(v);
              setShown(8);
            }}
            options={[
              { value: "recruiting", label: "Recruiting" },
              { value: "anytime", label: "Join anytime" },
              { value: "all", label: "All" },
            ]}
          />
        }
      />
      {recs.length === 0 ? (
        <div className="ledger">
          <EmptyState icon={Sparkle} title="No matches yet" line="Add a few interests to get matches." actions={<ButtonLink href="/profile#interests" variant="primary">Add interests</ButtonLink>} />
        </div>
      ) : visibleRecs.length === 0 && mode === "recruiting" ? (
        <div className="ledger px-4 py-4 text-[14px] text-ink-3">
          No recruitment dates posted for your matches yet.{" "}
          <button type="button" onClick={() => setMode("all")} className="font-medium text-blue-700 hover:underline">
            See all matches
          </button>
        </div>
      ) : visibleRecs.length === 0 ? (
        <div className="ledger px-4 py-4 text-[14px] text-ink-3">No matches in this view.</div>
      ) : (
        <>
          <div className="ledger">
            {visibleRecs.slice(0, shown).map((r) => (
              <FeedItem key={r.club.id} club={r.club} reasons={r.reasons} tier={r.tier} animateMeter={animateIds.has(r.club.id)} onDismiss={() => state.dismiss(r.club)} />
            ))}
          </div>
          {visibleRecs.length > shown && shown < 40 && (
            <div className="mt-3">
              <Button variant="ghost" onClick={() => setShown((s) => Math.min(s + 8, 40))}>
                Show more
              </Button>
            </div>
          )}
        </>
      )}
    </section>
  );

  const applicationsSection = (
    <section aria-labelledby="apps">
      <SectionHeader id="apps" title="Applications" action={<SectionLink href="/tracker">Open tracker</SectionLink>} />
      {totalApps === 0 ? (
        <div className="ledger px-4 py-4">
          <p className="text-[14px] text-ink-2">You&apos;re not tracking any clubs yet.</p>
          <p className="text-[14px] text-ink-3">Track a club from For You or Explore.</p>
        </div>
      ) : (
        <>
          <div className="flex h-2 overflow-hidden rounded-[999px] bg-surface-sunken" role="img" aria-label={`Pipeline: ${[...stageCounts].map(([k, v]) => `${STAGE_LABELS[k]} ${v}`).join(", ")}`}>
            {PIPELINE_ORDER.filter((s) => stageCounts.get(s)).map((s) => (
              <span key={s} style={{ width: `${((stageCounts.get(s) ?? 0) / totalApps) * 100}%`, backgroundColor: STAGE_COLORS[s] }} />
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {PIPELINE_ORDER.filter((s) => stageCounts.get(s)).map((s) => (
              <Link key={s} href={`/tracker?view=table&stage=${s}`} className="rounded-xs focus-visible:outline-2">
                <StatusPill stage={s}>
                  {STAGE_LABELS[s]} {stageCounts.get(s)}
                </StatusPill>
              </Link>
            ))}
          </div>
          {needsAction.length > 0 && (
            <div className="mt-4 grid gap-2">
              {needsAction.map(({ entry, club }) => (
                <TrackerCard key={entry.id} entry={entry} club={club} reminders={remindersByEntry.get(entry.id)} href={`/tracker?entry=${entry.id}`} />
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );

  const rail = (
    <div className="grid gap-10">
      {applicationsSection}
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
      {recent.length > 0 && (
        <section aria-labelledby="recent">
          <SectionHeader id="recent" title="Recently viewed" />
          <ul className="ledger">
            {recent.map((c) => (
              <li key={c.id} className="relative flex h-10 items-center gap-2.5 px-3 hover:bg-surface-hover">
                <ClubAvatar name={c.name} category={c.category} logoUrl={c.logoUrl} size={24} />
                <Link href={`/clubs/${c.slug}?from=For%20You`} className="truncate text-[14px] font-medium text-ink after:absolute after:inset-0">
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {google.connected ? (
        <p className="meta flex items-center justify-between text-ink-3">
          <span>Google Calendar synced{google.lastSyncedAt && now ? ` · ${relativeTime(google.lastSyncedAt, now)}` : ""}</span>
          <Link href="/settings#calendar" className="text-blue-700 hover:underline">
            Settings
          </Link>
        </p>
      ) : google.showCta && !ctaHidden ? (
        <section className="relative rounded-md border border-rule bg-surface p-4" aria-labelledby="gcal-cta">
          <span className="absolute right-2 top-2">
            <IconButton
              label="Hide for 30 days"
              size="sm"
              onClick={() => {
                setCtaHidden(true);
                startTransition(async () => void (await setPreference("hideGoogleCtaUntil", new Date(Date.now() + 30 * 86_400_000).toISOString())));
              }}
            >
              <X size={16} strokeWidth={1.75} />
            </IconButton>
          </span>
          <h3 id="gcal-cta" className="h3">
            Sync with Google Calendar
          </h3>
          <p className="mt-1 text-[14px] leading-5 text-ink-3">Club dates appear in a Quad calendar in your Google account.</p>
          <Link href="/settings#calendar" className={buttonClass("secondary", "sm", "mt-3")}>
            Connect
          </Link>
        </section>
      ) : null}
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
          <div className="2xl:hidden">{rail}</div>
          {feedSection}
        </div>
        <div className="hidden min-w-0 2xl:block">{rail}</div>
      </div>
    </>
  );
}

export function ForYouSkeleton() {
  return (
    <div aria-busy="true">
      <Skeleton className="h-9 w-72" />
      <Skeleton className="mt-2 h-4 w-56" />
      <div className="mt-8 grid min-w-0 gap-10 2xl:grid-cols-[minmax(0,1fr)_20rem] 2xl:gap-8">
        <div className="grid gap-10">
          <div>
            <Skeleton className="h-6 w-24" />
            <div className="ledger mt-3">
              {Array.from({ length: 3 }, (_, i) => (
                <div key={i} className="flex h-14 items-center gap-3 px-4">
                  <Skeleton className="h-10 w-12" />
                  <Skeleton className="h-4 flex-1" />
                </div>
              ))}
            </div>
          </div>
          <div>
            <Skeleton className="h-6 w-24" />
            <div className="ledger mt-3">
              {Array.from({ length: 4 }, (_, i) => (
                <div key={i} className="flex h-24 items-center gap-3 px-4">
                  <Skeleton className="size-12" />
                  <Skeleton className="h-4 flex-1" />
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="hidden min-w-0 2xl:block">
          <Skeleton className="h-6 w-28" />
          <Skeleton className="mt-3 h-2 w-full" />
          <Skeleton className="mt-4 h-24 w-full" />
          <Skeleton className="mt-2 h-24 w-full" />
        </div>
      </div>
    </div>
  );
}

"use client";
import {
  ArrowUpRight,
  Calendar as CalendarIcon,
  Check,
  ChevronDown,
  Copy,
  Share2,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { addClubEventToCalendar, hideAutoEvent, removeClubEventFromCalendar } from "@/app/(app)/actions/calendar";
import { usesQuadApplicantPortal } from "@/lib/application-clubs";
import { logClubView } from "@/app/(app)/actions/clubs";
import { BreadcrumbLabel } from "@/components/shell/AppShell";
import { RecruitmentStatusBadge, SectionHeader } from "@/components/quad/ClubBits";
import { ClubAboutContent, ClubMetadataRail, ClubProfileHeader } from "@/components/quad/ClubProfile";
import { TrackButton } from "@/components/quad/ClubActions";
import { ClubRow } from "@/components/quad/ClubRow";
import { EventRow } from "@/components/quad/EventRow";
import { useUserState } from "@/components/quad/UserState";
import { Button, buttonClass } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Bits";
import { Menu } from "@/components/ui/Menu";
import { SegmentedControl, Tabs } from "@/components/ui/SegmentedControl";
import { STAGE_LABELS } from "@/components/ui/Status";
import { useToast } from "@/components/ui/Toast";
import { useNow } from "@/components/ui/useNow";
import { formatLongDate, formatRange, zonedParts } from "@/lib/dates";
import { getRecruitmentStatus, pickRelevantCycle, TERM_LABEL } from "@/lib/recruitment";
import { cn } from "@/lib/cn";
import type { Club, ClubEvent, ClubPost, ClubSummary, RecruitmentCycle, TrackerEntry } from "@/lib/types";

const REQ_LABELS: Record<string, string> = { resume: "Resume", cover_letter: "Cover letter", essays: "Essays", portfolio: "Portfolio", other: "Other materials" };
export function ClubDetail({
  club,
  cycles,
  events,
  posts,
  similar,
  entry,
  included,
  excluded,
  autoAdd,
  signedIn,
  isAdmin,
}: {
  club: Club;
  cycles: RecruitmentCycle[];
  events: ClubEvent[];
  posts: ClubPost[];
  similar: ClubSummary[];
  entry: TrackerEntry | null;
  included: string[];
  excluded: string[];
  autoAdd: boolean;
  signedIn: boolean;
  isAdmin: boolean;
  googleConfigured: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const state = useUserState();
  const now = useNow();
  const [mobileTab, setMobileTab] = useState<"recruitment" | "about" | "events" | "posts">("recruitment");
  const [showPast, setShowPast] = useState(false);
  const [incl, setIncl] = useState(() => new Set(included));
  const [excl, setExcl] = useState(() => new Set(excluded));
  const [, startTransition] = useTransition();
  const summary = useMemo(() => ({ id: club.id, name: club.name }), [club]);
  const tracked = state.tracked.get(club.id);
  const adminEdit = isAdmin ? `/admin/clubs/${club.id}` : undefined;

  useEffect(() => {
    if (signedIn) void logClubView(club.id);
  }, [signedIn, club.id]);

  useEffect(() => {
    if (!window.location.hash.startsWith("#post-")) return;
    setMobileTab("posts");
    const targetId = window.location.hash.slice(1);
    const timer = window.setTimeout(() => document.getElementById(targetId)?.scrollIntoView({ behavior: "smooth", block: "start" }), 120);
    return () => window.clearTimeout(timer);
  }, [club.slug]);

  // Cycle selection
  const relevant = useMemo(() => (now ? pickRelevantCycle(cycles, now) : (cycles[0] ?? null)), [cycles, now]);
  const [cycleId, setCycleId] = useState<string | null>(null);
  const cycle = cycles.find((c) => c.id === cycleId) ?? (relevant ? cycles.find((c) => c.id === relevant.id) : null) ?? null;
  const status = now ? getRecruitmentStatus(cycles, now, club.applicationsOpenOverride ?? null) : null;
  const usesQuadPortal = usesQuadApplicantPortal(club.name);
  const applicationsOpen = status?.kind === "open_now";
  const applyUrl = usesQuadPortal ? cycle?.applyUrl ?? club.applyUrl : club.websiteUrl ?? cycle?.applyUrl ?? club.applyUrl;
  const externalApplyAction = !usesQuadPortal && applyUrl ? (
    <a href={applyUrl} target="_blank" rel="noreferrer" className={buttonClass("secondary", "md")}>
      Apply on club website
      <ArrowUpRight size={16} strokeWidth={1.75} aria-hidden="true" />
    </a>
  ) : null;

  const isIncluded = (eventId: string) => incl.has(eventId) || (Boolean(tracked) && autoAdd && !excl.has(eventId));
  const recruitmentTypes = new Set(["info_session", "coffee_chat", "interview", "deadline", "recruitment_event"]);
  const cycleEvents = events.filter((event) => recruitmentTypes.has(event.type) &&
    (!cycle || event.cycleId === cycle.id || (!event.cycleId && cycles.length <= 1)));
  const recruitmentItems = [
    ...cycleEvents.map((event) => ({ key: event.id, title: event.title, startsAt: event.startsAt, endsAt: event.endsAt, allDay: event.allDay, type: event.type, event })),
    ...(cycle?.opensAt && !cycleEvents.some((event) => /applications? (open|begin)/i.test(event.title))
      ? [{ key: "application-open", title: "Applications open", startsAt: cycle.opensAt, endsAt: null, allDay: false, type: "recruitment_event", event: null }] : []),
    ...(cycle?.deadlineAt && !cycleEvents.some((event) => event.type === "deadline")
      ? [{ key: "application-deadline", title: "Application deadline", startsAt: cycle.deadlineAt, endsAt: null, allDay: false, type: "deadline", event: null }] : []),
  ].sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  // Recruitment dates are already listed in the Recruitment section above.
  // Keep the Events section for other public events so dates appear once.
  const otherEvents = events.filter((event) => !recruitmentTypes.has(event.type));
  const upcoming = otherEvents.filter((e) => !now || new Date(e.endsAt ?? e.startsAt) >= now);
  const past = otherEvents.filter((e) => now && new Date(e.endsAt ?? e.startsAt) < now);

  const addEvents = (ids: string[], label?: string) => {
    if (!signedIn) {
      router.push(`/login?next=/clubs/${club.slug}`);
      return;
    }
    const before = new Set(incl);
    setIncl(new Set([...incl, ...ids]));
    setExcl(new Set([...excl].filter((x) => !ids.includes(x))));
    startTransition(async () => {
      const res = await addClubEventToCalendar(ids);
      if (!res.ok) {
        setIncl(before);
        toast({ message: `Couldn't add ${club.name} dates. Try again.`, tone: "error" });
      } else toast({ message: label ?? `Added ${ids.length} ${ids.length === 1 ? "date" : "dates"} to your calendar` });
    });
  };

  const toggleEvent = (e: ClubEvent) => {
    if (!signedIn) return router.push(`/login?next=/clubs/${club.slug}`);
    if (!isIncluded(e.id)) return addEvents([e.id], "Added to your calendar");
    if (incl.has(e.id)) {
      setIncl(new Set([...incl].filter((x) => x !== e.id)));
      startTransition(async () => {
        const res = await removeClubEventFromCalendar(e.id);
        if (!res.ok) toast({ message: "Couldn't update your calendar. Try again.", tone: "error" });
      });
    } else {
      setExcl(new Set([...excl, e.id]));
      startTransition(async () => {
        const res = await hideAutoEvent(e.id, true);
        if (!res.ok) toast({ message: "Couldn't update your calendar. Try again.", tone: "error" });
      });
    }
  };

  const share = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin + `/clubs/${club.slug}`);
      toast({ message: "Link copied" });
    } catch {
      window.prompt("Copy this link", window.location.origin + `/clubs/${club.slug}`);
    }
  };

  const prompts = cycle?.prompts ?? [];
  const requirements = (cycle?.requirements ?? []).filter((requirement) => requirement.toLowerCase() !== "resume");
  const hasApplication = prompts.length > 0 || requirements.length > 0;
  const completeness = Math.round(
    ([club.shortDescription, club.about, club.meetingDays.length, club.websiteUrl, cycles.length, events.length].filter(Boolean).length / 6) * 100,
  );

  const primaryAction = (() => {
    if (tracked) {
      return (
        <Menu
          label={tracked.pipeline === "application" ? "Application status" : "Tracking status"}
          align="end"
          items={[
            { label: "Open in Tracker", onSelect: () => router.push(`/tracker?entry=${tracked.entryId}`) },
          ]}
          trigger={(p) => (
            <button {...p} type="button" className={buttonClass("secondary", "md")}>
              {tracked.pipeline === "application" ? "Application" : "Tracking"} · {STAGE_LABELS[tracked.status === "result" ? (tracked.resultOutcome ?? "result") : tracked.status]}
            </button>
          )}
        />
      );
    }
    return <TrackButton club={summary} size="md" variant="primary" />;
  })();

  const recruitmentSection = (
    <section aria-labelledby="sec-recruitment" id="recruitment">
      <SectionHeader
        id="sec-recruitment"
        title="Recruitment"
        action={
          cycles.length > 1 ? (
            <SegmentedControl
              label="Recruitment cycle"
              value={cycle?.id ?? ""}
              onChange={(v) => setCycleId(v)}
              options={cycles.map((c) => ({ value: c.id, label: `${TERM_LABEL[c.term]} ${c.year}` }))}
            />
          ) : undefined
        }
      />
      {recruitmentItems.length > 0 ? (
        <div>
          <ul className="divide-y divide-rule overflow-hidden rounded-md border border-rule bg-surface">
            {recruitmentItems.map((item) => {
              const start = zonedParts(item.startsAt);
              const end = item.endsAt ? zonedParts(item.endsAt) : null;
              const midnight = start.hour === 0 && start.minute === 0;
              const endMidnight = end && end.hour === 0 && end.minute === 0;
              const lastDate = item.endsAt && endMidnight ? new Date(Date.parse(item.endsAt) - 1).toISOString() : item.endsAt;
              const dateLabel = lastDate && formatLongDate(lastDate) !== formatLongDate(item.startsAt)
                ? `${formatLongDate(item.startsAt)} – ${formatLongDate(lastDate)}`
                : formatLongDate(item.startsAt);
              const timeLabel = !item.allDay && !midnight
                ? formatRange(item.startsAt, item.endsAt && !endMidnight && formatLongDate(item.endsAt) === formatLongDate(item.startsAt) ? item.endsAt : null)
                : null;
              return (
                <li key={item.key} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="font-bold text-ink">{item.title}</p>
                    <p className="mt-0.5 text-[14px] text-ink-3">{dateLabel}{timeLabel ? ` · ${timeLabel} PT` : ""}</p>
                    {item.event?.location && <p className="text-[14px] text-ink-3">{item.event.location}</p>}
                  </div>
                  {item.event && <Button variant="secondary" size="sm" onClick={() => toggleEvent(item.event!)}>{isIncluded(item.event.id) ? "On your calendar" : "Add to calendar"}</Button>}
                </li>
              );
            })}
          </ul>
          {cycleEvents.length > 0 && (
            <div className="mt-3 flex justify-end">
              <Button variant="secondary" size="sm" icon={<CalendarIcon size={16} strokeWidth={1.75} />} onClick={() => addEvents(cycleEvents.map((event) => event.id))}>Add all dates to calendar</Button>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-md border border-dashed border-rule-strong p-5">
          <h3 className="h3">{club.recruitingWindow ? "Recruitment dates coming soon" : "Recruitment not listed yet"}</h3>
          {club.recruitingWindow ? (
            <p className="mt-1 text-[14px] leading-5 text-ink-3">
              Recruitment is typically held in {club.recruitingWindow}. Specific dates have not been posted yet.
            </p>
          ) : (
            <p className="mt-1 text-[14px] leading-5 text-ink-3">Recruitment dates have not been posted here yet.</p>
          )}
        </div>
      )}
    </section>
  );

  const applicationSection = hasApplication ? (
    <section aria-labelledby="sec-application" className="border-t border-rule pt-10">
      <SectionHeader
        id="sec-application"
        title="Application"
        action={
          prompts.length > 0 ? (
            <Button
              variant="ghost"
              size="sm"
              icon={<Copy size={14} strokeWidth={1.75} aria-hidden="true" />}
              onClick={async () => {
                const text = prompts.map((p, i) => `${i + 1}. ${p.prompt}${p.wordLimit ? ` (${p.wordLimit} words)` : ""}`).join("\n\n");
                try {
                  await navigator.clipboard.writeText(text);
                  toast({ message: "Copied" });
                } catch {
                  window.prompt("Copy prompts", text);
                }
              }}
            >
              Copy prompts
            </Button>
          ) : undefined
        }
      />
      {requirements.length > 0 && (
        <ul className="mb-4 grid gap-1.5">
          {requirements.map((r) => (
            <li key={r} className="flex items-center gap-2 text-[17px] leading-7 text-ink-2">
              <Check size={16} strokeWidth={1.75} className="text-ink-3" aria-hidden="true" />
              {REQ_LABELS[r] ?? r}
            </li>
          ))}
        </ul>
      )}
      {prompts.length > 0 && (
        <ol className="grid gap-4">
          {prompts.map((p, i) => (
            <li key={p.id} className="grid grid-cols-[24px_minmax(0,1fr)] gap-2">
              <span className="meta pt-1 text-ink-3">{String(i + 1).padStart(2, "0")}</span>
              <div>
                <p className="prose-quad text-[17px] leading-[27px] text-ink">{p.prompt}</p>
                {p.wordLimit && <p className="meta mt-1 text-ink-3">{p.wordLimit} words</p>}
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  ) : null;

  const aboutSection = club.about || club.activities.length > 0 || club.memberRoles.length > 0 || club.focusAreas.length > 0 || club.pastProjects.length > 0 ? (
    <section aria-labelledby="sec-about" id="about" className="border-t border-rule pt-10">
      <SectionHeader id="sec-about" title="About" />
      <ClubAboutContent club={club} />
      {club.pastProjects.length > 0 && <div className="mt-6"><h3 className="h3">Past projects and case studies</h3><div className="mt-3 grid gap-3 sm:grid-cols-2">{club.pastProjects.map((project, i) => <article key={`${project.title}-${i}`} className="rounded-md border border-rule bg-surface p-4"><h4 className="font-bold text-ink">{project.title}</h4>{project.description && <p className="mt-2 text-[14px] leading-5 text-ink-2">{project.description}</p>}</article>)}</div></div>}
    </section>
  ) : null;

  const postsSection = posts.length ? <section aria-labelledby="sec-posts" className="border-t border-rule pt-10"><SectionHeader id="sec-posts" title="Posts and updates" /><div className="grid gap-4">{posts.map((post) => <article id={`post-${post.id}`} key={post.id} className="scroll-mt-24 overflow-hidden rounded-md border border-rule bg-surface">{post.imageUrl && <img src={post.imageUrl} alt="" className="max-h-[420px] w-full object-cover" loading="lazy" /> }<div className="p-4 md:p-5"><p className="meta text-ink-3">{formatLongDate(post.publishedAt)}</p><h3 className="h3 mt-1">{post.title}</h3><p className="mt-3 whitespace-pre-line text-[15px] leading-6 text-ink-2">{post.body}</p>{post.linkUrl && <a className="mt-4 inline-flex items-center gap-1 text-[14px] font-semibold text-blue-700 hover:underline" href={post.linkUrl} target="_blank" rel="noreferrer">Learn more <ArrowUpRight size={14} /></a>}</div></article>)}</div></section> : null;

  const eventRow = (e: ClubEvent) => (
    <EventRow
      key={e.id}
      title={e.title}
      type={e.type}
      startsAt={e.startsAt}
      endsAt={e.endsAt}
      allDay={e.allDay}
      location={e.location}
      included={signedIn && isIncluded(e.id)}
      onToggleInclude={() => toggleEvent(e)}
    />
  );

  const eventsSection =
    otherEvents.length > 0 ? (
      <section aria-labelledby="sec-events" className="border-t border-rule pt-10">
        <SectionHeader id="sec-events" title="Events" />
        {upcoming.length > 0 && <div className="ledger">{upcoming.map(eventRow)}</div>}
        {past.length > 0 && (
          <div className="mt-3">
            <button type="button" aria-expanded={showPast} onClick={() => setShowPast((v) => !v)} className="flex items-center gap-1.5 text-[14px] font-medium text-ink-2 hover:text-ink">
              <ChevronDown size={16} strokeWidth={1.75} className={cn("transition-transform", showPast && "rotate-180")} aria-hidden="true" />
              Past events ({past.length})
            </button>
            {showPast && <div className="ledger mt-2 opacity-80">{past.map(eventRow)}</div>}
          </div>
        )}
      </section>
    ) : null;

  const similarSection =
    similar.length > 0 ? (
      <section aria-labelledby="sec-similar" className="border-t border-rule pt-10">
        <SectionHeader id="sec-similar" title="Similar clubs" />
        <div className="ledger">
          {similar.map((c) => (
            <ClubRow key={c.id} club={c} compact from="Explore" />
          ))}
        </div>
      </section>
    ) : null;

  const aside = <ClubMetadataRail club={club} recruitmentModel={usesQuadPortal ? "Apply on Quad" : "Apply on club website"} adminEdit={adminEdit} completeness={completeness} />;

  return (
    <div data-club-page className="mx-auto w-full max-w-[1200px] px-4 pb-28 pt-10 md:px-6 md:pb-16 lg:px-8">
      <BreadcrumbLabel label={club.name} />
      <ClubProfileHeader
        club={club}
        mobileStatus={<RecruitmentStatusBadge cycles={cycles} applicationsOpenOverride={club.applicationsOpenOverride} />}
        actions={
          <div className="flex min-w-0 items-start gap-2">
            <div className="flex min-w-0 flex-col items-start gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {primaryAction}
                {externalApplyAction}
                {usesQuadPortal && (applicationsOpen ? (
                  <Link href={`/clubs/${club.slug}/apply`} className={buttonClass("primary", "md")}>Apply on Quad</Link>
                ) : status && (
                  <span className="rounded-sm border border-rule bg-surface px-3 py-2 text-[14px] font-medium text-ink-3">
                    Applications not open
                  </span>
                ))}
              </div>
              <RecruitmentStatusBadge cycles={cycles} applicationsOpenOverride={club.applicationsOpenOverride} />
            </div>
            <Button variant="ghost" size="md" icon={<Share2 size={16} strokeWidth={1.75} aria-hidden="true" />} onClick={share}>Share</Button>
          </div>
        }
      />

      {/* Mobile: collapsible tabs */}
      <div className="mt-8 md:hidden">
        <Tabs
          label="Club sections"
          value={mobileTab}
          onChange={setMobileTab}
          tabs={[
            { value: "recruitment", label: "Recruitment" },
            { value: "about", label: "About" },
            { value: "events", label: "Events" },
            { value: "posts", label: `Posts${posts.length ? ` · ${posts.length}` : ""}` },
          ]}
        />
        <div role="tabpanel" id={`panel-${mobileTab}`} aria-labelledby={`tab-${mobileTab}`} className="mt-6 space-y-10">
          {mobileTab === "recruitment" && (
            <>
              {recruitmentSection}
              {applicationSection}
            </>
          )}
          {mobileTab === "about" && <>{aboutSection}{aside}</>}
          {mobileTab === "events" && (eventsSection ?? <p className="text-[14px] text-ink-3">No events listed yet.</p>)}
          {mobileTab === "posts" && (postsSection ?? <p className="text-[14px] text-ink-3">No posts yet.</p>)}
        </div>
        <div className="mt-10">{similarSection}</div>
      </div>

      <div className="mt-12 hidden gap-12 md:grid lg:grid-cols-12">
        <div className="space-y-10 lg:col-span-8">
          {recruitmentSection}
          {applicationSection}
          {aboutSection}
          {eventsSection}
          {postsSection}
          {similarSection}
        </div>
        <div className="lg:col-span-4">{aside}</div>
      </div>

      {/* Mobile sticky action bar above the tab bar */}
      <div className="fixed inset-x-0 bottom-[calc(56px+env(safe-area-inset-bottom))] z-20 flex items-center gap-2 border-t border-rule bg-surface px-4 py-2 md:hidden">
        {externalApplyAction && <a href={applyUrl!} target="_blank" rel="noreferrer" className={buttonClass("secondary", "sm")}>Apply on website <ArrowUpRight size={14} aria-hidden="true" /></a>}
        {signedIn && usesQuadPortal && <Link href={`/clubs/${club.slug}/apply`} className={buttonClass("secondary", "sm")}>Apply</Link>}
        <div className="flex-1 [&>*]:w-full [&_a]:w-full [&_button]:w-full">{primaryAction}</div>
        <Button variant="ghost" size="md" aria-label="Share" onClick={share} icon={<Share2 size={16} strokeWidth={1.75} aria-hidden="true" />} />
      </div>

    </div>
  );
}

export function ClubSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[1040px] px-4 pt-10 md:px-6 lg:px-8" aria-busy="true">
      <div className="flex gap-4">
        <Skeleton className="size-16" />
        <div className="flex-1">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="mt-2 h-10 w-2/3" />
          <Skeleton className="mt-3 h-4 w-1/2" />
        </div>
      </div>
      <div className="mt-10 grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="mt-3 h-32 w-full" />
        </div>
        <div className="lg:col-span-4">
          <Skeleton className="h-80 w-full" />
        </div>
      </div>
    </div>
  );
}

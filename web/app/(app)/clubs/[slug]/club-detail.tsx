"use client";
import {
  ArrowUpRight,
  Calendar as CalendarIcon,
  CalendarClock,
  Check,
  ChevronDown,
  Copy,
  FileText,
  GraduationCap,
  Link2,
  Mail,
  Share2,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition, type ReactNode } from "react";
import { addClubEventToCalendar, hideAutoEvent, removeClubEventFromCalendar } from "@/app/(app)/actions/calendar";
import { usesQuadApplicantPortal } from "@/lib/application-clubs";
import { logClubView } from "@/app/(app)/actions/clubs";
import { BreadcrumbLabel } from "@/components/shell/AppShell";
import { ClubAvatar, RecruitmentStatusBadge, SectionHeader } from "@/components/quad/ClubBits";
import { TrackButton } from "@/components/quad/ClubActions";
import { ClubRow } from "@/components/quad/ClubRow";
import { EventRow } from "@/components/quad/EventRow";
import { Timeline, type TimelineStage } from "@/components/quad/Timeline";
import { useUserState } from "@/components/quad/UserState";
import { Button, buttonClass } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Bits";
import { Menu } from "@/components/ui/Menu";
import { SegmentedControl, Tabs } from "@/components/ui/SegmentedControl";
import { STAGE_LABELS } from "@/components/ui/Status";
import { useToast } from "@/components/ui/Toast";
import { useNow } from "@/components/ui/useNow";
import { cn } from "@/lib/cn";
import { formatLongDate } from "@/lib/dates";
import { getRecruitmentStatus, pickRelevantCycle, TERM_LABEL } from "@/lib/recruitment";
import { DAY_LABELS } from "@/lib/taxonomy";
import type { Club, ClubEvent, ClubPost, ClubSummary, RecruitmentCycle, TrackerEntry } from "@/lib/types";

const REQ_LABELS: Record<string, string> = { resume: "Resume", cover_letter: "Cover letter", essays: "Essays", portfolio: "Portfolio", other: "Other materials" };
const FORMAT_LABELS: Record<string, string> = { in_person: "In person", hybrid: "Hybrid", online: "Online" };
const MEMBER_LABELS: Record<string, string> = { undergraduate: "Undergraduate", graduate: "Graduate", both: "Undergraduate and graduate" };

function meetingTimeLabel(t: string | null): string | null {
  if (!t) return null;
  const [start] = t.split("-");
  const [h, m] = start.split(":").map(Number);
  if (Number.isNaN(h)) return t;
  const d = new Date(Date.UTC(2000, 0, 1, h, m));
  return new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: "UTC" }).format(d);
}

function hostOf(url: string) {
  try {
    return new URL(url).host.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/** Plain text with paragraphs and "- " bullet lines; no raw HTML (Part 11.8). */
function RichText({ text }: { text: string }) {
  const blocks = text.split(/\n{2,}/);
  return (
    <div className="prose-quad space-y-4 text-justify text-[17px] leading-[27px] text-ink-2">
      {blocks.map((b, i) => {
        const lines = b.split("\n");
        if (lines.every((l) => /^\s*-\s+/.test(l))) {
          return (
            <ul key={i} className="list-disc space-y-1 pl-5">
              {lines.map((l, j) => (
                <li key={j}>{l.replace(/^\s*-\s+/, "")}</li>
              ))}
            </ul>
          );
        }
        return <p key={i}>{b}</p>;
      })}
    </div>
  );
}

function Fact({ icon, label, children, unknown, adminEdit }: { icon: ReactNode; label: string; children?: ReactNode; unknown?: boolean; adminEdit?: string }) {
  return (
    <div className="grid grid-cols-[16px_minmax(0,1fr)] gap-x-2.5 py-2.5">
      <span className="mt-0.5 text-ink-3" aria-hidden="true">
        {icon}
      </span>
      <div className="min-w-0">
        <dt className="label text-ink-3">{label}</dt>
        <dd className="mt-1 text-[17px] leading-[26px] text-ink">
          {unknown ? (
            <span className="italic text-ink-4">
              Not listed yet
              {adminEdit && (
                <Link href={adminEdit} className="ml-2 not-italic text-[13px] font-medium text-blue-700 hover:underline">
                  Edit
                </Link>
              )}
            </span>
          ) : (
            children
          )}
        </dd>
      </div>
    </div>
  );
}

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
  const status = now ? getRecruitmentStatus(cycles, now) : null;
  const usesQuadPortal = usesQuadApplicantPortal(club.name);
  const applyUrl = usesQuadPortal ? cycle?.applyUrl ?? club.applyUrl : club.websiteUrl ?? cycle?.applyUrl ?? club.applyUrl;
  const externalApplyAction = !usesQuadPortal && applyUrl ? (
    <a href={applyUrl} target="_blank" rel="noreferrer" className={buttonClass("secondary", "md")}>
      Apply on club website
      <ArrowUpRight size={16} strokeWidth={1.75} aria-hidden="true" />
    </a>
  ) : null;

  const isIncluded = (eventId: string) => incl.has(eventId) || (Boolean(tracked) && autoAdd && !excl.has(eventId));
  const cycleEvents = cycle ? events.filter((e) => e.cycleId === cycle.id) : [];
  const upcoming = events.filter((e) => !now || new Date(e.endsAt ?? e.startsAt) >= now);
  const past = events.filter((e) => now && new Date(e.endsAt ?? e.startsAt) < now);

  const stages: TimelineStage[] = [];
  if (cycle) {
    const ofType = (t: string) => cycleEvents.filter((e) => e.type === t);
    if (cycle.opensAt) stages.push({ key: "open", label: "Applications open", date: cycle.opensAt });
    const info = ofType("info_session");
    if (info.length) info.forEach((e, i) => stages.push({ key: `info-${e.id}`, label: info.length > 1 ? `Info session ${i + 1}` : "Info session", date: e.startsAt, eventIds: [e.id] }));
    else if (cycle.hasInfoSession) stages.push({ key: "info", label: "Info session", date: null });
    if (cycle.deadlineAt) stages.push({ key: "deadline", label: "Application deadline", date: cycle.deadlineAt });
    const coffee = ofType("coffee_chat");
    if (coffee.length) stages.push({ key: "coffee", label: "Coffee chats", date: coffee[0].startsAt, eventIds: coffee.map((e) => e.id) });
    else if (cycle.hasCoffeeChats) stages.push({ key: "coffee", label: "Coffee chats", date: null });
    const interviews = ofType("interview");
    if (interviews.length) stages.push({ key: "interview", label: "Interviews", date: interviews[0].startsAt, eventIds: interviews.map((e) => e.id) });
    else if (cycle.hasInterviews) stages.push({ key: "interview", label: "Interviews", date: null });
    if (cycle.decisionsAt) stages.push({ key: "decisions", label: "Decisions", date: cycle.decisionsAt });
  }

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

  const facts: string[] = [];
  if (club.meetingDays.length) facts.push(`Meets ${club.meetingDays.map((d) => DAY_LABELS[d - 1]).join(", ")}${club.meetingTime ? ` ${meetingTimeLabel(club.meetingTime)}` : ""}`);

  const prompts = cycle?.prompts ?? [];
  const requirements = cycle?.requirements ?? [];
  const hasApplication = prompts.length > 0 || requirements.length > 0;
  const hasAbout = Boolean(club.about || club.activities.length || club.memberRoles.length || club.focusAreas.length || club.pastProjects.length);
  const completeness = Math.round(
    ([club.shortDescription, club.about, club.meetingDays.length, club.websiteUrl, cycles.length, events.length].filter(Boolean).length / 6) * 100,
  );

  const primaryAction = (() => {
    if (usesQuadPortal && status?.kind === "open_now" && applyUrl) {
      return (
        <a
          href={applyUrl}
          target="_blank"
          rel="noreferrer"
          className={buttonClass("primary", "md")}
        >
          Apply
          <ArrowUpRight size={16} strokeWidth={1.75} aria-hidden="true" />
        </a>
      );
    }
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
      {cycle && stages.length > 0 ? (
        <div>
          <div className="rounded-md border border-rule bg-surface p-5">
            <Timeline stages={stages} onAdd={(s) => addEvents(s.eventIds ?? [])} />
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            {applyUrl ? (
              <a href={applyUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-blue-700 hover:underline">
                <span className="meta">{hostOf(applyUrl)}</span>
                <ArrowUpRight size={14} strokeWidth={1.75} aria-hidden="true" />
              </a>
            ) : (
              <span />
            )}
            {cycleEvents.length > 0 && (
              <Button variant="secondary" size="sm" icon={<CalendarIcon size={16} strokeWidth={1.75} aria-hidden="true" />} onClick={() => addEvents(cycleEvents.map((e) => e.id))}>
                Add all dates to calendar
              </Button>
            )}
          </div>
        </div>
      ) : (
        <div className="rounded-md border border-dashed border-rule-strong p-5">
          <h3 className="h3">Recruitment not listed yet</h3>
          <p className="mt-1 text-[14px] leading-5 text-ink-3">Recruitment dates have not been posted here yet.</p>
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

  const aboutSection = hasAbout ? (
    <section aria-labelledby="sec-about" id="about" className="border-t border-rule pt-10">
      <SectionHeader id="sec-about" title="About" />
      {club.about && <RichText text={club.about} />}
      {club.activities.length > 0 && (
        <>
          <h3 className="h3 mt-5">Activities</h3>
          <ul className="prose-quad mt-3 list-disc space-y-2 pl-5 text-[17px] leading-[27px] text-ink-2">
            {club.activities.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        </>
      )}
      {club.memberRoles.length > 0 && <><h3 className="h3 mt-5">Member roles</h3><ul className="prose-quad mt-3 list-disc space-y-2 pl-5 text-[17px] leading-[27px] text-ink-2">{club.memberRoles.map((role) => <li key={role}>{role}</li>)}</ul></>}
      {club.focusAreas.length > 0 && <><h3 className="h3 mt-5">Focus areas</h3><ul className="prose-quad mt-3 list-disc space-y-2 pl-5 text-[17px] leading-[27px] text-ink-2">{club.focusAreas.map((area) => <li key={area}>{area}</li>)}</ul></>}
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
    events.length > 0 ? (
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

  const aside = (
    <aside className="lg:sticky lg:top-20 lg:self-start" aria-label="Club facts">
      <dl className="grid divide-y divide-rule rounded-md border border-rule bg-surface px-4 md:grid-cols-2 md:divide-y-0 lg:grid-cols-1 lg:divide-y">
        <Fact
          icon={<CalendarClock size={16} strokeWidth={1.75} />}
          label="Meetings"
          unknown={!club.meetingDays.length && !club.meetingTime && !club.meetingFormat && !club.meetingLocation}
          adminEdit={adminEdit}
        >
          {[
            club.meetingDays.map((d) => DAY_LABELS[d - 1]).join(", "),
            meetingTimeLabel(club.meetingTime),
            club.meetingFormat ? FORMAT_LABELS[club.meetingFormat] : null,
            club.meetingLocation,
          ]
            .filter(Boolean)
            .join(" · ")}
        </Fact>
        <Fact
          icon={<FileText size={16} strokeWidth={1.75} />}
          label="Recruitment model"
          adminEdit={adminEdit}
        >
          Application required
        </Fact>
        <Fact icon={<GraduationCap size={16} strokeWidth={1.75} />} label="Majors">
          {club.majors.length ? club.majors.join(", ") : "All majors"}
        </Fact>
        <Fact icon={<Users size={16} strokeWidth={1.75} />} label="Member type">
          {MEMBER_LABELS[club.memberType]}
        </Fact>
        <Fact icon={<Mail size={16} strokeWidth={1.75} />} label="Contact" unknown={!club.contactEmail} adminEdit={adminEdit}>
          <a href={`mailto:${club.contactEmail}`} className="break-all text-blue-700 hover:underline">
            {club.contactEmail}
          </a>
        </Fact>
        <Fact icon={<Link2 size={16} strokeWidth={1.75} />} label="Links" unknown={!club.websiteUrl && !club.instagramUrl && !club.linkedinUrl} adminEdit={adminEdit}>
          <span className="flex flex-wrap gap-x-3">
            {(
              [
                ["Website", club.websiteUrl],
                ["Instagram", club.instagramUrl],
                ["LinkedIn", club.linkedinUrl],
              ] as const
            )
              .filter(([, u]) => u)
              .map(([l, u]) => (
                <a key={l} href={u!} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 text-blue-700 hover:underline">
                  {l}
                  <ArrowUpRight size={14} strokeWidth={1.75} aria-hidden="true" />
                </a>
              ))}
          </span>
        </Fact>
      </dl>
      {isAdmin && (
        <div className="mt-6 flex items-center justify-between gap-3">
          <Link href={`/admin/clubs/${club.id}`} className={buttonClass("secondary", "sm")}>
            Edit club
          </Link>
          <span className="meta text-ink-3">Profile {completeness}% complete</span>
        </div>
      )}
      <p className="meta mt-6 text-ink-3">
        {club.soleVerified
          ? `Source: UCLA student organization directory. Last updated ${formatLongDate(club.updatedAt)}.`
          : "Added by Quad. Not yet matched to the UCLA directory."}
      </p>
    </aside>
  );

  return (
    <div data-club-page className="mx-auto w-full max-w-[1200px] px-4 pb-28 pt-10 md:px-6 md:pb-16 lg:px-8">
      <BreadcrumbLabel label={club.name} />
      <header className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
        <div className="flex min-w-0 gap-4">
          <ClubAvatar name={club.name} category={club.category} logoUrl={club.logoUrl} size={96} />
          <div className="min-w-0">
            <p className="eyebrow text-ink-3">
              {club.category}
              {club.memberType === "graduate" && " · GRADUATE"}
            </p>
            <h1 tabIndex={-1} className="display-xl mt-1 line-clamp-2 text-ink outline-none md:line-clamp-none">
              {club.name}
            </h1>
            {club.shortDescription && (
              <p className="mt-3 line-clamp-3 max-w-[62ch] text-[17px] leading-[27px] text-ink-2">
                {club.shortDescription}{" "}
                {club.about && (
                  <a href="#about" className="font-medium text-blue-700 hover:underline">
                    Read more
                  </a>
                )}
              </p>
            )}
            <p className="mt-4 text-[14px] leading-5 text-ink-3">{facts.length ? facts.join(" · ") : "Details not listed yet"}</p>
          </div>
        </div>
        <div className="hidden shrink-0 flex-col items-end gap-3 md:flex">
          <div className="flex items-center gap-2">
            {primaryAction}
            {externalApplyAction}
            {signedIn && usesQuadPortal && <Link href={`/clubs/${club.slug}/apply`} className={buttonClass("secondary", "md")}>Apply on Quad</Link>}
            <Button variant="ghost" size="md" icon={<Share2 size={16} strokeWidth={1.75} aria-hidden="true" />} onClick={share}>
              Share
            </Button>
          </div>
          <RecruitmentStatusBadge cycles={cycles} />
        </div>
        <div className="md:hidden">
          <RecruitmentStatusBadge cycles={cycles} />
        </div>
      </header>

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
          {mobileTab === "about" && (
            <>
              {aboutSection ?? <p className="text-[14px] text-ink-3">Details not listed yet</p>}
              {aside}
            </>
          )}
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

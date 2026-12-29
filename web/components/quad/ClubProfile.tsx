"use client";
import { ArrowRight, ArrowUpRight, CalendarClock, Copy, FileText, GraduationCap, Link2, Mail, Users } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { ClubAvatar } from "@/components/quad/ClubBits";
import { buttonClass } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { formatLongDate } from "@/lib/dates";
import { DAY_LABELS } from "@/lib/taxonomy";
import type { Club } from "@/lib/types";

const FORMAT_LABELS: Record<string, string> = { in_person: "In person", hybrid: "Hybrid", online: "Online" };
const MEMBER_LABELS: Record<string, string> = { undergraduate: "Undergraduate", graduate: "Graduate", both: "Undergraduate and graduate" };

export function ClubProfileHeader({ club, actions, mobileStatus }: { club: Club; actions: ReactNode; mobileStatus: ReactNode }) {
  return (
    <header className="grid min-w-0 gap-6 md:grid-cols-[minmax(0,1fr)_auto] md:items-start">
      <div className="flex min-w-0 items-start gap-4">
        <ClubAvatar name={club.name} category={club.category} logoUrl={club.logoUrl} size={96} />
        <div className="min-w-0 flex-1">
          <p className="eyebrow text-ink-3">{club.category}{club.memberType === "graduate" && " · GRADUATE"}</p>
          <h1 tabIndex={-1} className="display-xl mt-1 line-clamp-2 max-w-[18ch] text-[clamp(2.1rem,4.5vw,4.5rem)] leading-[1.02] text-ink outline-none">
            {club.name}
          </h1>
          {club.shortDescription && <Tagline text={club.shortDescription} hasAbout={Boolean(club.about)} />}
          <HeaderHighlights club={club} />
        </div>
      </div>
      <div className="hidden min-w-0 items-start gap-2 md:flex md:justify-self-end">{actions}</div>
      <div className="md:hidden">{mobileStatus}</div>
    </header>
  );
}

function Tagline({ text, hasAbout }: { text: string; hasAbout: boolean }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <div className="mt-3 flex min-w-0 items-baseline gap-2 text-[17px] leading-6 text-ink-2">
      <p className={cn("min-w-0 flex-1", expanded ? "whitespace-normal" : "truncate")}>{text}</p>
      {hasAbout && <button type="button" onClick={() => setExpanded((value) => !value)} aria-expanded={expanded} className="shrink-0 font-medium text-ink hover:underline">{expanded ? "Show less" : "Read more"}</button>}
    </div>
  );
}

function HeaderHighlights({ club }: { club: Club }) {
  const facts = [
    club.meetingDays.length ? `Meets ${club.meetingDays.map((day) => DAY_LABELS[day - 1]).join(", ")}` : null,
    club.meetingTime,
    club.meetingFormat ? FORMAT_LABELS[club.meetingFormat] : null,
  ].filter(Boolean);
  return facts.length ? <p className="mt-3 text-[14px] leading-5 text-ink-3">{facts.join(" · ")}</p> : null;
}

function Fact({ icon, label, children, className }: { icon: ReactNode; label: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn("grid grid-cols-[16px_minmax(0,1fr)] gap-x-2.5 py-2.5", className)}>
      <span className="mt-0.5 text-ink-3" aria-hidden="true">{icon}</span>
      <div className="min-w-0">
        <dt className="label text-ink-3">{label}</dt>
        <dd className="mt-1 text-[15px] leading-6 text-ink">{children}</dd>
      </div>
    </div>
  );
}

function ContactValue({ email }: { email: string }) {
  const toast = useToast();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(email);
      toast({ message: "Email copied" });
    } catch {
      window.prompt("Copy email address", email);
    }
  };
  return (
    <div className="flex min-w-0 items-center gap-2">
      <a href={`mailto:${email}`} className="min-w-0 break-all text-blue-700 hover:underline">{email}</a>
      <button type="button" onClick={() => void copy()} aria-label={`Copy ${email}`} title="Copy email" className="inline-flex size-7 shrink-0 items-center justify-center rounded-sm text-ink-3 hover:bg-hover-tint hover:text-ink">
        <Copy size={14} strokeWidth={1.75} aria-hidden="true" />
      </button>
    </div>
  );
}

export function ClubMetadataRail({ club, recruitmentModel, adminEdit, completeness }: { club: Club; recruitmentModel: string; adminEdit?: string; completeness: number }) {
  const meeting = [
    club.meetingDays.map((day) => DAY_LABELS[day - 1]).join(", "),
    club.meetingTime,
    club.meetingFormat ? FORMAT_LABELS[club.meetingFormat] : null,
    club.meetingLocation,
  ].filter(Boolean).join(" · ");
  const hasLinks = Boolean(club.websiteUrl || club.instagramUrl || club.linkedinUrl);
  return (
    <aside className="lg:sticky lg:top-20 lg:self-start" aria-label="Club facts">
      <dl className="grid divide-y divide-rule rounded-md border border-rule bg-surface px-4 md:grid-cols-2 md:divide-y-0 lg:grid-cols-1 lg:divide-y">
        {meeting && <Fact icon={<CalendarClock size={16} strokeWidth={1.75} />} label="Meetings">{meeting}</Fact>}
        <Fact icon={<FileText size={16} strokeWidth={1.75} />} label="Recruitment model">{recruitmentModel}</Fact>
        <Fact icon={<GraduationCap size={16} strokeWidth={1.75} />} label="Majors">{club.majors.length ? club.majors.join(", ") : "All majors"}</Fact>
        <Fact icon={<Users size={16} strokeWidth={1.75} />} label="Member type">{MEMBER_LABELS[club.memberType]}</Fact>
        {club.contactEmail && <Fact icon={<Mail size={16} strokeWidth={1.75} />} label="Contact"><ContactValue email={club.contactEmail} /></Fact>}
        {hasLinks && (
          <Fact icon={<Link2 size={16} strokeWidth={1.75} />} label="Links">
            <span className="flex flex-wrap gap-x-3 gap-y-1">
              {([ ["Website", club.websiteUrl], ["Instagram", club.instagramUrl], ["LinkedIn", club.linkedinUrl] ] as const).filter(([, url]) => url).map(([label, url]) => (
                <a key={label} href={url!} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 text-blue-700 hover:underline">{label}<ArrowUpRight size={14} strokeWidth={1.75} aria-hidden="true" /></a>
              ))}
            </span>
          </Fact>
        )}
      </dl>
      {adminEdit && <div className="mt-5 flex items-center justify-between gap-3"><Link href={adminEdit} className={buttonClass("secondary", "sm")}>Edit club</Link><span className="meta text-ink-3">Profile {completeness}% complete</span></div>}
      <p className="meta mt-5 text-ink-3">{club.soleVerified ? `Source: UCLA student organization directory. Last updated ${formatLongDate(club.updatedAt)}.` : "Added by Quad. Not yet matched to the UCLA directory."}</p>
    </aside>
  );
}

function aboutHighlights(about: string): string[] {
  const sentences = about.match(/[^.!?]+[.!?]?/g) ?? [];
  return sentences.map((sentence) => sentence.trim()).filter((sentence) => /\d|award|named best|named most/i.test(sentence)).slice(0, 3);
}

function roleOrder(role: string): number | null {
  const value = role.toLowerCase();
  const steps = ["new member", "member", "analyst", "consultant", "project lead", "project manager", "director", "vice president", "president", "board", "alumni"];
  const index = steps.findIndex((step) => value.includes(step));
  return index < 0 ? null : index;
}

export function ClubAboutContent({ club }: { club: Club }) {
  const highlights = aboutHighlights(club.about ?? "");
  const rankedRoles = club.memberRoles.map((role) => ({ role, rank: roleOrder(role) }));
  const hierarchicalRoles = rankedRoles.length > 1 && rankedRoles.every((item) => item.rank !== null) && rankedRoles.every((item, index) => index === 0 || item.rank! >= rankedRoles[index - 1].rank!);
  return (
    <>
      {club.about && <div className="max-w-[65ch]">{highlights.length > 0 && <ul aria-label="Club highlights" className="mb-5 flex flex-wrap gap-2">{highlights.map((highlight) => <li key={highlight} className="rounded-sm border border-rule bg-surface px-3 py-2 text-[13px] leading-5 text-ink-2">{highlight}</li>)}</ul>}<RichText text={club.about} /></div>}
      {club.activities.length > 0 && <><h3 className="h3 mt-5">Activities</h3><ul className="prose-quad mt-3 max-w-[65ch] list-disc space-y-2 pl-5 text-[17px] leading-[27px] text-ink-2">{club.activities.map((activity) => <li key={activity}>{activity}</li>)}</ul></>}
      {club.memberRoles.length > 0 && <><h3 className="h3 mt-5">Member roles</h3>{hierarchicalRoles ? <ol aria-label="Member role progression" className="mt-3 flex flex-wrap items-center gap-2">{rankedRoles.map(({ role }, index) => <li key={role} className="flex items-center gap-2"><span className="rounded-sm border border-rule bg-surface px-3 py-2 text-[14px] text-ink-2">{role}</span>{index < rankedRoles.length - 1 && <ArrowRight size={15} className="text-ink-4" aria-hidden="true" />}</li>)}</ol> : <ul className="prose-quad mt-3 max-w-[65ch] list-disc space-y-2 pl-5 text-[17px] leading-[27px] text-ink-2">{club.memberRoles.map((role) => <li key={role}>{role}</li>)}</ul>}</>}
      {club.focusAreas.length > 0 && <><h3 className="h3 mt-5">Focus areas</h3><ul className="mt-3 flex flex-wrap gap-2">{club.focusAreas.map((area) => <li key={area}><Link href={`/explore?q=${encodeURIComponent(area)}`} className="inline-flex rounded-full border border-rule-strong bg-surface px-3 py-1.5 text-[13px] font-medium text-ink-2 hover:border-ink-3 hover:text-ink">{area}</Link></li>)}</ul></>}
    </>
  );
}

function RichText({ text }: { text: string }) {
  const blocks = text.split(/\n{2,}/);
  return <div className="prose-quad space-y-4 text-justify text-[17px] leading-[27px] text-ink-2">{blocks.map((block, index) => {
    const lines = block.split("\n");
    if (lines.every((line) => /^\s*-\s+/.test(line))) return <ul key={index} className="list-disc space-y-1 pl-5">{lines.map((line, lineIndex) => <li key={lineIndex}>{line.replace(/^\s*-\s+/, "")}</li>)}</ul>;
    return <p key={index}>{block}</p>;
  })}</div>;
}

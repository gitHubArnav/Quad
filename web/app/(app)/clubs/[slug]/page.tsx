import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { Suspense } from "react";
import { getClubBySlug, getClubIndex, getSlugRedirect } from "@/lib/data/clubs";
import { getCalendarInclusions, getTrackerEntries, getViewer } from "@/lib/data/user";
import { isGoogleConfigured } from "@/lib/env";
import { ClubDetail, ClubSkeleton } from "./club-detail";
import type { ClubSummary } from "@/lib/types";

export async function generateMetadata({ params }: PageProps<"/clubs/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const data = await getClubBySlug(slug);
  if (!data) return { title: "Club not found" };
  return {
    title: data.club.name,
    description: data.club.shortDescription ?? `${data.club.name} at UCLA: recruitment dates, time commitment and how to join.`,
  };
}

function similarClubs(all: ClubSummary[], clubId: string, category: string, tags: string[]): ClubSummary[] {
  return all
    .filter((c) => c.id !== clubId)
    .map((c) => ({ c, overlap: (c.category === category ? 2 : 0) + c.tags.filter((t) => tags.includes(t)).length }))
    .filter((x) => x.c.category === category || x.overlap >= 2)
    .sort((a, b) => b.overlap - a.overlap || a.c.name.localeCompare(b.c.name))
    .slice(0, 4)
    .map((x) => x.c);
}

async function ClubContent({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const data = await getClubBySlug(slug);
  if (!data) {
    const target = await getSlugRedirect(slug);
    if (target) permanentRedirect(target);
    notFound();
  }
  const [index, viewer] = await Promise.all([getClubIndex(), getViewer()]);
  const summary = index.ok ? index.clubs.find((c) => c.id === data.club.id) : undefined;
  const similar = index.ok ? similarClubs(index.clubs, data.club.id, data.club.category, data.club.tags) : [];
  let entry = null;
  let included: string[] = [];
  let excluded: string[] = [];
  let autoAdd = true;
  if (viewer) {
    const [entries, inc] = await Promise.all([getTrackerEntries(), getCalendarInclusions()]);
    entry = entries.find((e) => e.clubId === data.club.id) ?? null;
    included = [...inc.included];
    excluded = [...inc.excluded];
    autoAdd = viewer.profile?.autoAddTrackedEvents ?? true;
  }
  return (
    <ClubDetail
      club={data.club}
      cycles={data.cycles}
      events={data.events}
      saveCount={summary?.saveCount ?? 0}
      similar={similar}
      entry={entry}
      included={included}
      excluded={excluded}
      autoAdd={autoAdd}
      signedIn={Boolean(viewer)}
      isAdmin={viewer?.profile?.role === "admin"}
      googleConfigured={isGoogleConfigured()}
    />
  );
}

export default function ClubPage({ params }: PageProps<"/clubs/[slug]">) {
  return (
    <Suspense fallback={<ClubSkeleton />}>
      <ClubContent params={params} />
    </Suspense>
  );
}

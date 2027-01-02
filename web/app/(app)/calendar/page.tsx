import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { PageContainer } from "@/components/quad/PageHeader";
import { getCalendar, getPersonalEvents, getViewer } from "@/lib/data/user";
import { env } from "@/lib/env";
import { currentTime } from "@/lib/dates";
import { CalendarSkeleton, CalendarView } from "./calendar-view";

export const metadata: Metadata = { title: "Calendar" };

async function CalendarData() {
  const viewer = await getViewer();
  const now = currentTime();
  const from = new Date(now - 120 * 86_400_000);
  const to = new Date(now + 365 * 86_400_000);
  const [items, personal] = await Promise.all([
    getCalendar(from, to).catch(() => null),
    getPersonalEvents(),
  ]);
  return (
    <CalendarView
      items={items}
      personal={personal}
      feedUrl={viewer?.profile ? `${env.siteUrl}/api/calendar/feed/${viewer.profile.icsToken}.ics` : null}
    />
  );
}

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const params = await searchParams;
  if (params.view === "posts") redirect("/posts");
  return (
    <PageContainer wide>
      <Suspense fallback={<CalendarSkeleton />}>
        <CalendarData />
      </Suspense>
    </PageContainer>
  );
}

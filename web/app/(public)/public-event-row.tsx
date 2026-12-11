"use client";
import { EventRow } from "@/components/quad/EventRow";
import type { ClubEvent } from "@/lib/types";

export function PublicEventRow({ event }: { event: ClubEvent & { clubName: string; clubSlug: string } }) {
  return (
    <EventRow
      title={event.title}
      type={event.type}
      startsAt={event.startsAt}
      endsAt={event.endsAt}
      allDay={event.allDay}
      clubName={event.clubName}
      location={event.location}
      href={`/clubs/${event.clubSlug}`}
    />
  );
}

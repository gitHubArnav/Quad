import { describe, expect, it } from "vitest";
import { buildIcs, escapeIcs, foldLine } from "@/lib/ics";
import type { CalendarItem } from "@/lib/types";

const item = (o: Partial<CalendarItem>): CalendarItem => ({
  key: "k", kind: "club_event", sourceId: "abc", type: "info_session", title: "Info, session; one", startsAt: "2027-01-08T00:00:00Z", endsAt: null,
  allDay: false, location: null, url: null, description: null, clubId: null, clubName: "Bruin Club", clubSlug: "bruin-club", ...o,
});

describe("ics", () => {
  it("escapes", () => expect(escapeIcs("a,b;c\\d\ne")).toBe("a\\,b\\;c\\\\d\\ne"));
  it("folds at 75 octets", () => {
    const f = foldLine("X".repeat(200));
    expect(f.split("\r\n").every((l) => new TextEncoder().encode(l).length <= 75)).toBe(true);
  });
  it("uses UTC times and stable UIDs", () => {
    const out = buildIcs([item({})], { now: new Date("2027-01-01T00:00:00Z") });
    expect(out).toContain("UID:club_event-abc@quad");
    expect(out).toContain("DTSTART:20270108T000000Z");
    expect(out).toContain("DTEND:20270108T003000Z");
  });
  it("all-day events use DATE values in Pacific", () => {
    const out = buildIcs([item({ allDay: true, startsAt: "2027-01-08T08:00:00Z" })]);
    expect(out).toContain("DTSTART;VALUE=DATE:20270108");
    expect(out).toContain("DTEND;VALUE=DATE:20270109");
  });
  it("deadline is a 30 minute block ending at the deadline", () => {
    const out = buildIcs([item({ kind: "deadline", type: "deadline", startsAt: "2027-01-16T07:59:00Z" })]);
    expect(out).toContain("DTSTART:20270116T072900Z");
    expect(out).toContain("SUMMARY:Due: Bruin Club application");
  });
});

// ICS builder (RFC 5545). Times are written in UTC ("Z"), which fixes the floating local
// times of the old client-side exporter. Escaping logic is carried over from that exporter.
import { dayKey, addDays } from "./dates";
import type { CalendarItem } from "./types";

export function escapeIcs(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

/** Fold lines at 75 octets (UTF-8), continuation lines start with a space. */
export function foldLine(line: string): string {
  const encoder = new TextEncoder();
  if (encoder.encode(line).length <= 75) return line;
  const out: string[] = [];
  let current = "";
  let currentBytes = 0;
  for (const ch of line) {
    const b = encoder.encode(ch).length;
    const limit = out.length === 0 ? 75 : 74;
    if (currentBytes + b > limit) {
      out.push(current);
      current = ch;
      currentBytes = b;
    } else {
      current += ch;
      currentBytes += b;
    }
  }
  out.push(current);
  return out.join("\r\n ");
}

export function icsUtc(date: Date | string): string {
  return new Date(date).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

function icsDate(key: string): string {
  return key.replace(/-/g, "");
}

export type IcsOptions = { siteUrl?: string; calendarName?: string; now?: Date };

export function itemUid(item: Pick<CalendarItem, "kind" | "sourceId">): string {
  return `${item.kind}-${item.sourceId}@quad`;
}

export function buildIcs(items: CalendarItem[], opts: IcsOptions = {}): string {
  const now = opts.now ?? new Date();
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Quad//Club Calendar//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeIcs(opts.calendarName ?? "Quad")}`,
    "X-WR-TIMEZONE:America/Los_Angeles",
  ];
  for (const item of items) {
    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${itemUid(item)}`);
    lines.push(`DTSTAMP:${icsUtc(now)}`);
    if (item.allDay) {
      const start = dayKey(item.startsAt);
      const end = item.endsAt ? addDays(dayKey(item.endsAt), 1) : addDays(start, 1);
      lines.push(`DTSTART;VALUE=DATE:${icsDate(start)}`);
      lines.push(`DTEND;VALUE=DATE:${icsDate(end)}`);
    } else if (item.kind === "deadline") {
      // Deadlines: a 30-minute event ending at the deadline.
      const end = new Date(item.startsAt);
      lines.push(`DTSTART:${icsUtc(new Date(end.getTime() - 30 * 60_000))}`);
      lines.push(`DTEND:${icsUtc(end)}`);
    } else {
      const start = new Date(item.startsAt);
      const fallbackMinutes = item.kind === "reminder" ? 15 : 30;
      const end = item.endsAt ? new Date(item.endsAt) : new Date(start.getTime() + fallbackMinutes * 60_000);
      lines.push(`DTSTART:${icsUtc(start)}`);
      lines.push(`DTEND:${icsUtc(end)}`);
    }
    lines.push(`SUMMARY:${escapeIcs(summaryFor(item))}`);
    const description = [item.description, item.clubSlug && opts.siteUrl ? `${opts.siteUrl}/clubs/${item.clubSlug}` : null, item.url]
      .filter(Boolean)
      .join("\n");
    if (description) lines.push(`DESCRIPTION:${escapeIcs(description)}`);
    if (item.location) lines.push(`LOCATION:${escapeIcs(item.location)}`);
    const url = item.url ?? (item.clubSlug && opts.siteUrl ? `${opts.siteUrl}/clubs/${item.clubSlug}` : null);
    if (url) lines.push(`URL:${url}`);
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.map(foldLine).join("\r\n") + "\r\n";
}

export function summaryFor(item: CalendarItem): string {
  if (item.kind === "deadline") return `Due: ${item.clubName ?? item.title} application`;
  if (item.kind === "reminder") return `Reminder: ${item.title}${item.clubName ? ` · ${item.clubName}` : ""}`;
  if (item.kind === "club_event" && item.clubName && !item.title.includes(item.clubName)) return `${item.title} · ${item.clubName}`;
  return item.title;
}

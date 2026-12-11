// Date helpers. All display and input happens in America/Los_Angeles (Part 14.5).
// No date library: Intl only.

export const TZ = "America/Los_Angeles";
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

type Parts = { year: number; month: number; day: number; hour: number; minute: number; second: number; weekday: number };

const partsFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
  weekday: "short",
});

const WEEKDAYS: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };

/** Wall-clock parts of an instant in Pacific Time. weekday: 1=Mon … 7=Sun. */
export function zonedParts(date: Date | string | number): Parts {
  const d = new Date(date);
  const out: Record<string, string> = {};
  for (const p of partsFormatter.formatToParts(d)) out[p.type] = p.value;
  return {
    year: Number(out.year),
    month: Number(out.month),
    day: Number(out.day),
    hour: Number(out.hour) % 24,
    minute: Number(out.minute),
    second: Number(out.second),
    weekday: WEEKDAYS[out.weekday] ?? 1,
  };
}

/** Offset of Pacific Time from UTC (minutes, e.g. -480 or -420) at an instant. */
export function tzOffsetMinutes(date: Date): number {
  const p = zonedParts(date);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return Math.round((asUtc - Math.floor(date.getTime() / 1000) * 1000) / MINUTE);
}

/** The instant for a Pacific wall-clock time. Handles DST (gaps resolve forward). */
export function zonedTimeToUtc(year: number, month: number, day: number, hour = 0, minute = 0): Date {
  const guess = new Date(Date.UTC(year, month - 1, day, hour, minute));
  let offset = tzOffsetMinutes(guess);
  let result = new Date(guess.getTime() - offset * MINUTE);
  const offset2 = tzOffsetMinutes(result);
  if (offset2 !== offset) {
    offset = offset2;
    result = new Date(guess.getTime() - offset * MINUTE);
  }
  return result;
}

/** "YYYY-MM-DD" day key in Pacific Time. */
export function dayKey(date: Date | string | number): string {
  const p = zonedParts(date);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

export function parseDayKey(key: string): { year: number; month: number; day: number } {
  const [y, m, d] = key.split("-").map(Number);
  return { year: y, month: m, day: d };
}

/** Midnight Pacific at the start of the day containing `date`. */
export function startOfDay(date: Date | string | number): Date {
  const p = zonedParts(date);
  return zonedTimeToUtc(p.year, p.month, p.day);
}

export function addDays(key: string, n: number): string {
  const { year, month, day } = parseDayKey(key);
  const d = new Date(Date.UTC(year, month - 1, day + n));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}

/** Weekday for a day key: 1=Mon … 7=Sun. */
export function weekdayOfKey(key: string): number {
  const { year, month, day } = parseDayKey(key);
  const w = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return w === 0 ? 7 : w;
}

export function startOfWeekMonday(key: string): string {
  return addDays(key, -(weekdayOfKey(key) - 1));
}

/** 42 day keys (6 weeks), Monday start, covering the given month. Ported from the old monthDays logic. */
export function monthGrid(year: number, month: number): { key: string; inMonth: boolean }[] {
  const first = `${year}-${String(month).padStart(2, "0")}-01`;
  const start = startOfWeekMonday(first);
  return Array.from({ length: 42 }, (_, i) => {
    const key = addDays(start, i);
    return { key, inMonth: parseDayKey(key).month === month };
  });
}

const dateFmt = new Intl.DateTimeFormat("en-US", { timeZone: TZ, weekday: "short", month: "short", day: "numeric" });
const shortDateFmt = new Intl.DateTimeFormat("en-US", { timeZone: TZ, month: "short", day: "numeric" });
const longDateFmt = new Intl.DateTimeFormat("en-US", { timeZone: TZ, month: "short", day: "numeric", year: "numeric" });
const timeFmt = new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour: "numeric", minute: "2-digit" });
const monthFmt = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "long", year: "numeric" });

/** "Thu, Jan 7" */
export function formatDate(date: Date | string): string {
  return dateFmt.format(new Date(date));
}
/** "Jan 7" */
export function formatShortDate(date: Date | string): string {
  return shortDateFmt.format(new Date(date));
}
/** "Nov 27, 2026" */
export function formatLongDate(date: Date | string): string {
  return longDateFmt.format(new Date(date));
}
/** "4:00 PM" */
export function formatTime(date: Date | string): string {
  return timeFmt.format(new Date(date));
}
/** "4:00–5:30 PM" (or "11:00 AM–12:30 PM" when the period differs) */
export function formatRange(start: Date | string, end?: Date | string | null): string {
  const s = formatTime(start);
  if (!end) return s;
  const e = formatTime(end);
  const sp = s.slice(-2);
  const ep = e.slice(-2);
  return sp === ep ? `${s.slice(0, -3)}–${e}` : `${s}–${e}`;
}
/** "Due Jan 15, 11:59 PM" */
export function formatDeadline(date: Date | string): string {
  return `Due ${formatShortDate(date)}, ${formatTime(date)}`;
}
/** "January 2027" for a year/month. */
export function formatMonth(year: number, month: number): string {
  return monthFmt.format(new Date(Date.UTC(year, month - 1, 1)));
}
/** "Jan 4 – 10, 2027" or "Dec 28 – Jan 3, 2027" for a week starting at a day key. */
export function formatWeekRange(startKey: string): string {
  const endKey = addDays(startKey, 6);
  const s = parseDayKey(startKey);
  const e = parseDayKey(endKey);
  const mon = (m: number) => new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" }).format(new Date(Date.UTC(2000, m - 1, 1)));
  if (s.month === e.month) return `${mon(s.month)} ${s.day} – ${e.day}, ${e.year}`;
  return `${mon(s.month)} ${s.day} – ${mon(e.month)} ${e.day}, ${e.year}`;
}

/**
 * "2m ago", "3d ago", "just now". The spec asks for Intl.RelativeTimeFormat; its narrow
 * English output differs across ICU versions ("2 min. ago" vs "2m ago"), so the compact
 * unit labels are produced here and Intl is used for anything beyond a year.
 */
export function relativeTime(date: Date | string, now: Date = new Date()): string {
  const diff = now.getTime() - new Date(date).getTime();
  const abs = Math.abs(diff);
  if (abs < MINUTE) return "just now";
  const future = diff < 0;
  let text: string;
  if (abs < HOUR) text = `${Math.round(abs / MINUTE)}m`;
  else if (abs < DAY) text = `${Math.round(abs / HOUR)}h`;
  else if (abs < 30 * DAY) text = `${Math.round(abs / DAY)}d`;
  else if (abs < 365 * DAY) text = `${Math.round(abs / (30 * DAY))}mo`;
  else return new Intl.RelativeTimeFormat("en", { numeric: "always" }).format(Math.round(-diff / (365 * DAY)), "year");
  return future ? `in ${text}` : `${text} ago`;
}

export type Countdown = { label: string; tone: "soon" | "passed" | "normal" };

/** Countdown chip label: "Today", "Tomorrow", "6h left", "3d left", "Closed". */
export function countdown(target: Date | string, now: Date = new Date()): Countdown {
  const t = new Date(target).getTime();
  const diff = t - now.getTime();
  if (diff <= 0) return { label: "Closed", tone: "passed" };
  const tone = diff <= 72 * HOUR ? "soon" : "normal";
  const todayKey = dayKey(now);
  const targetKey = dayKey(t);
  if (diff < 12 * HOUR && targetKey === todayKey) return { label: `${Math.max(1, Math.ceil(diff / HOUR))}h left`, tone };
  if (targetKey === todayKey) return { label: "Today", tone };
  if (targetKey === addDays(todayKey, 1)) return { label: "Tomorrow", tone };
  const days = Math.round((startOfDay(t).getTime() - startOfDay(now).getTime()) / DAY);
  return { label: `${days}d left`, tone };
}

/** Value for <input type="datetime-local"> in Pacific Time. */
export function toZonedInputValue(date: Date | string | null | undefined): string {
  if (!date) return "";
  const p = zonedParts(date);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${p.year}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}`;
}

/** Parse a datetime-local value as Pacific Time → ISO string. */
export function fromZonedInputValue(value: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?$/.exec(value);
  if (!m) return null;
  return zonedTimeToUtc(Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4] ?? 0), Number(m[5] ?? 0)).toISOString();
}

/** Morning before 12:00, afternoon until 17:00, evening after (Pacific). */
export function greeting(now: Date = new Date()): "Good morning" | "Good afternoon" | "Good evening" {
  const h = zonedParts(now).hour;
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

/** Term label for a date, e.g. "winter". Used by "Closed for winter". */
export function termOf(date: Date | string): "fall" | "winter" | "spring" | "summer" {
  const m = zonedParts(date).month;
  if (m >= 9 && m <= 12) return "fall";
  if (m <= 3) return "winter";
  if (m <= 6) return "spring";
  return "summer";
}

export { DAY, HOUR, MINUTE };

/** Current instant. Kept in one place so request-time reads are explicit. */
export function currentTime(): number {
  return Date.now();
}

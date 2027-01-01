export const SCHEDULING_ZONE = "America/Los_Angeles";

export function pacificParts(date: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: SCHEDULING_ZONE, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? "";
  return { day: `${get("year")}-${get("month")}-${get("day")}`, time: `${get("hour")}:${get("minute")}` };
}

export function calendarDate(day: string) { return new Date(`${day}T12:00:00Z`); }
export function dayKey(date: Date) { return date.toISOString().slice(0, 10); }
export function shiftMonth(day: string, amount: number) {
  const date = calendarDate(day);
  return dayKey(new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + amount, 1, 12)));
}
export function pacificInstant(day: string, time: string) {
  const target = Date.parse(`${day}T${time}:00Z`);
  let instant = target;
  for (let i = 0; i < 3; i++) {
    const local = pacificParts(new Date(instant));
    instant += target - Date.parse(`${local.day}T${local.time}:00Z`);
  }
  return new Date(instant).toISOString();
}
export function formatClock(time: string) {
  const [hour, minute] = time.split(":").map(Number);
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour < 12 ? "AM" : "PM"}`;
}

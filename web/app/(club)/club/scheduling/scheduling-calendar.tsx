"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { calendarDate, dayKey, formatClock, pacificInstant, shiftMonth } from "@/lib/scheduling-calendar";

type CalendarEvent = { id: string; day: string; time: string; label: string };
const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function SchedulingCalendar({ selected, onSelect, events = [], today }: {
  selected: string; onSelect: (day: string) => void; events?: CalendarEvent[]; today: string;
}) {
  const [month, setMonth] = useState(selected.slice(0, 7) + "-01");
  const first = calendarDate(month);
  const start = new Date(first);
  start.setUTCDate(1 - first.getUTCDay());
  const days = Array.from({ length: 42 }, (_, index) => {
    const date = new Date(start);
    date.setUTCDate(start.getUTCDate() + index);
    return dayKey(date);
  });
  return <div className="overflow-hidden rounded-md border border-rule bg-surface">
    <div className="flex items-center justify-between gap-2 border-b border-rule p-3">
      <h3 className="text-[16px] font-bold text-ink">{first.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" })}</h3>
      <div className="flex gap-1">{([-1, 1] as const).map((step) => <button key={step} type="button" aria-label={step < 0 ? "Previous month" : "Next month"} onClick={() => setMonth(shiftMonth(month, step))} className="grid size-9 place-items-center rounded-sm border border-rule hover:bg-hover-tint">{step < 0 ? <ChevronLeft size={17} /> : <ChevronRight size={17} />}</button>)}</div>
    </div>
    <div className="grid grid-cols-7 bg-surface-sunken">{weekdays.map((day) => <div key={day} className="py-2 text-center text-[11px] font-bold text-ink-3">{day}</div>)}</div>
    <div className="grid grid-cols-7">{days.map((day) => {
      const entries = events.filter((event) => event.day === day).sort((a, b) => a.time.localeCompare(b.time));
      const inMonth = day.startsWith(month.slice(0, 7));
      return <button key={day} type="button" aria-label={`${day}${entries.length ? `, ${entries.length} slots` : ""}`} aria-pressed={selected === day}
        onClick={() => { onSelect(day); if (!inMonth) setMonth(day.slice(0, 7) + "-01"); }}
        className={`min-h-12 min-w-0 border-t border-r border-rule p-1.5 text-left align-top sm:min-h-20 sm:p-2 ${selected === day ? "bg-blue-100 text-ink ring-1 ring-inset ring-blue-600" : inMonth ? "text-ink hover:bg-hover-tint" : "bg-surface-sunken/40 text-ink-4"}`}>
        <span className={`inline-block text-[13px] font-semibold ${day === today ? "underline decoration-2 underline-offset-4" : ""}`}>{Number(day.slice(-2))}</span>
        {entries.length > 0 && <span className="mt-1 block text-[10px] font-semibold text-blue-700">{entries.length} slot{entries.length === 1 ? "" : "s"}</span>}
        <span className="hidden lg:block">{entries.slice(0, 2).map((entry) => <span key={entry.id} className="mt-1 block truncate rounded-sm bg-surface-sunken px-1 py-0.5 text-[11px] text-ink-2">{formatClock(entry.time)} · {entry.label}</span>)}</span>
      </button>;
    })}</div>
  </div>;
}

const times = Array.from({ length: 56 }, (_, i) => {
  const minutes = 8 * 60 + i * 15;
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
});

export function SlotDatePicker({ today }: { today: string }) {
  const [day, setDay] = useState(today);
  const [time, setTime] = useState("09:00");
  const [duration, setDuration] = useState(30);
  const [hour, minute] = time.split(":").map(Number);
  const endMinutes = hour * 60 + minute + duration;
  const endTime = `${String(Math.floor(endMinutes / 60)).padStart(2, "0")}:${String(endMinutes % 60).padStart(2, "0")}`;
  return <section className="grid gap-3">
    <h3 className="text-[16px] font-bold text-ink">Date and time</h3>
    <SchedulingCalendar selected={day} onSelect={setDay} today={today} />
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="grid min-w-0 gap-1.5 text-[14px] font-semibold">Start time<select value={time} onChange={(e) => setTime(e.target.value)} className="h-10 min-w-0 rounded-sm border border-rule-strong bg-surface px-3 font-normal">{times.map((t) => <option key={t} value={t}>{formatClock(t)}</option>)}</select></label>
      <label className="grid min-w-0 gap-1.5 text-[14px] font-semibold">Duration<select value={duration} onChange={(e) => setDuration(Number(e.target.value))} className="h-10 min-w-0 rounded-sm border border-rule-strong bg-surface px-3 font-normal">{[15, 30, 45, 60, 90, 120].map((d) => <option key={d} value={d}>{d} minutes</option>)}</select></label>
    </div>
    <p className="meta text-ink-3">Ends at {formatClock(endTime)} Pacific time</p>
    <input type="hidden" name="startsAt" value={pacificInstant(day, time)} />
    <input type="hidden" name="endsAt" value={pacificInstant(day, endTime)} />
  </section>;
}

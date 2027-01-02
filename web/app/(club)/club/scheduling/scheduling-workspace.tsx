"use client";

import { SchedulingCalendar, SlotDatePicker } from "./scheduling-calendar";
import { formatClock, pacificParts } from "@/lib/scheduling-calendar";
import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, X, UsersRound, LockKeyhole, Trash2 } from "lucide-react";
import { readInterviewNotes, writeInterviewNotes } from "@/lib/interview-notes";
import { ActionPanel } from "@/components/applications/ActionPanel";
import { deleteInterviewSlot, saveInterviewSlot, updateInterviewStaffing } from "@/app/(app)/actions/recruitment";

type Person = { id: string; name: string };
type Slot = { id: string; kind: string; startsAt: string; endsAt: string; location: string; bookable: boolean; officerIds: string[]; notes: string; applicant: string | null };
export type SchedulingClub = { id: string; name: string; applicants: Person[]; officers: Person[]; slots: Slot[]; invitations: { id: string; kind: string; name: string }[] };
const kindLabel = (kind: string) => kind === "coffee_chat" ? "Coffee chat" : "Interview";
const field = "h-10 w-full rounded-sm border border-rule-strong bg-surface px-3 text-[14px] text-ink";

function Staffing({ officers, selected = [] }: { officers: Person[]; selected?: string[] }) {
  return <details className="rounded-md border border-rule bg-surface-sunken/40 p-4">
    <summary className="cursor-pointer text-[15px] font-bold text-ink"><UsersRound size={16} className="mr-2 inline" />Club officers {selected.length ? `(${selected.length} assigned)` : ""}</summary>
    <div className="mt-3 grid gap-2">{officers.length ? officers.map((officer) => <label key={officer.id} className="flex items-center gap-3 rounded-sm border border-rule bg-surface px-3 py-2 text-[14px] font-medium"><input type="checkbox" name="officerId" value={officer.id} defaultChecked={selected.includes(officer.id)} />{officer.name}</label>) : <p className="text-[14px] text-ink-3">No club officers available. Add an interviewer by name below.</p>}</div>
  </details>;
}

function InterviewNotes({ initial = "", suggested = [] }: { initial?: string; suggested?: string[] }) {
  const inputId = useId();
  const [original] = useState(() => readInterviewNotes(initial));
  const [names, setNames] = useState(original.names);
  const [notes, setNotes] = useState(original.notes);
  const [draft, setDraft] = useState("");
  const add = (value: string) => {
    const name = value.trim().slice(0, 100);
    if (!name || names.some((n) => n.toLowerCase() === name.toLowerCase())) return;
    const next = [...names, name];
    if (writeInterviewNotes(next, notes).length > 2000) return;
    setNames(next); setDraft("");
  };
  return <section className="grid gap-4 rounded-md border border-rule bg-surface-sunken/40 p-4 sm:p-5">
    <div><h3 className="flex items-center gap-2 text-[16px] font-bold text-ink"><UsersRound size={18} aria-hidden="true" />Interview team</h3>
      <p className="mt-1 text-[13px] leading-5 text-ink-3">Add interviewers by name or reuse a name from another slot.</p></div>
    <div className="grid gap-2">
      {names.length === 0 && <p className="rounded-sm border border-rule bg-surface px-3 py-2 text-[13px] text-ink-3">No interviewers added by name yet. Add a name below.</p>}
      <label htmlFor={inputId} className="text-[14px] font-bold text-ink">Interviewer name</label>
      <div className="flex gap-2"><input id={inputId} value={draft} maxLength={100} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(draft); } }} className={field + " min-w-0 flex-1"} placeholder="Enter full name" />
        <button type="button" className="inline-flex shrink-0 items-center gap-1.5 rounded-sm bg-blue-700 px-3 text-[14px] font-semibold text-white disabled:opacity-50" disabled={!draft.trim()} onClick={() => add(draft)}><Plus size={15} />Add</button></div>
      {suggested.filter((name) => !names.includes(name)).length > 0 && <select aria-label="Reuse an interview officer name" value="" className={field} onChange={(e) => add(e.target.value)}><option value="">Choose a previously added name</option>{suggested.filter((name) => !names.includes(name)).map((name) => <option key={name} value={name}>{name}</option>)}</select>}
      {names.length > 0 && <div className="flex flex-wrap gap-2">{names.map((name) => <span key={name} className="inline-flex items-center gap-2 rounded-full border border-rule bg-surface px-3 py-1.5 text-[13px] font-semibold text-ink">{name}<button type="button" aria-label={`Remove ${name}`} className="rounded-full text-ink-3 hover:text-ink" onClick={() => setNames(names.filter((n) => n !== name))}><X size={14} /></button></span>)}</div>}
    </div>
    <div className="grid gap-2 border-t border-rule pt-4"><label className="flex items-center gap-2 text-[14px] font-bold text-ink"><LockKeyhole size={15} aria-hidden="true" />Internal officer notes
</label>
      <textarea aria-label="Internal officer notes" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={Math.max(0, 2000 - writeInterviewNotes(names, "").length)} placeholder="Add private scheduling details…" rows={3} className="w-full rounded-sm border border-rule-strong bg-surface p-3 text-[14px] text-ink" />
      <p className="meta text-ink-3">Visible to the club team. Names do not create accounts.</p></div>
    <input type="hidden" name="privateNotes" value={writeInterviewNotes(names, notes)} />
  </section>;
}

function DeleteSlotButton({ clubId, slotId }: { clubId: string; slotId: string }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const router = useRouter();
  return <div className="mt-3 flex flex-wrap items-center gap-3">
    <button type="button" disabled={pending} onClick={() => {
      if (!window.confirm("Delete this scheduled event? Any applicant booking for this time will be removed.")) return;
      const form = new FormData(); form.set("clubId", clubId); form.set("slotId", slotId);
      setError("");
      startTransition(async () => {
        const result = await deleteInterviewSlot(form);
        if (result.ok) router.refresh();
        else setError(result.error);
      });
    }} className="inline-flex h-9 items-center gap-2 rounded-sm border border-red-300 px-3 text-[13px] font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60">
      <Trash2 size={15} aria-hidden="true" />{pending ? "Deleting…" : "Delete scheduled event"}
    </button>
    {error && <p role="alert" className="text-[13px] text-red-700">{error}</p>}
  </div>;
}

function SlotForm({ club, mode, selectedApplicationId, today }: { club: SchedulingClub; mode: "slot" | "assign" | "invite"; selectedApplicationId: string; today: string }) {
  return <ActionPanel action={saveInterviewSlot} submitLabel={mode === "slot" ? "Create slot" : mode === "assign" ? "Assign time" : "Invite to book"} success="Scheduling updated." localDates>
    <input type="hidden" name="clubId" value={club.id} /><input type="hidden" name="mode" value={mode} />
    {mode !== "slot" && <label className="grid gap-1.5 text-[14px] font-semibold text-ink">Applicant<select name="applicationId" required defaultValue={club.applicants.some((a) => a.id === selectedApplicationId) ? selectedApplicationId : ""} className={field}><option value="">Choose applicant</option>{club.applicants.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>}
    <label className="grid gap-1.5 text-[14px] font-semibold text-ink">Meeting type<select name="kind" className={field}><option value="coffee_chat">Coffee chat</option><option value="interview">Interview</option></select></label>
    {mode !== "invite" && <>
      <SlotDatePicker today={today} />
      <label className="grid gap-1.5 text-[14px] font-semibold text-ink">Location or meeting link<input name="location" maxLength={300} className={field + " min-w-0 font-normal"} /></label>
      <label className="grid gap-1.5 text-[14px] font-semibold text-ink">Notes for applicant<textarea name="publicNotes" maxLength={2000} className="rounded-sm border border-rule p-3" /></label>
      <Staffing officers={club.officers} />
      <InterviewNotes suggested={[...new Set(club.slots.flatMap((s) => readInterviewNotes(s.notes).names))]} />
    </>}
  </ActionPanel>;
}

function ClubCalendar({ club, today }: { club: SchedulingClub; today: string }) {
  const [selected, setSelected] = useState(today);
  const events = club.slots.map((slot) => {
    const { day, time } = pacificParts(new Date(slot.startsAt));
    return { id: slot.id, day, time, label: slot.applicant ?? (slot.bookable ? "Open booking" : "Unassigned") };
  });
  const selectedSlots = events.filter((event) => event.day === selected).sort((a, b) => a.time.localeCompare(b.time));
  return <section className="mt-5 grid gap-3">
    <h3 className="text-[18px] font-bold text-ink">Scheduling calendar</h3>
    <SchedulingCalendar selected={selected} onSelect={setSelected} events={events} today={today} />
    <div className="rounded-md border border-rule bg-surface p-4">
      <h4 className="font-bold text-ink">{selected} · Pacific time</h4>
      {selectedSlots.length ? <ul className="mt-3 grid gap-2">{selectedSlots.map((event) => {
        const slot = club.slots.find((s) => s.id === event.id)!;
        return <li key={event.id} className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-rule px-3 py-2 text-[14px]">
          <span className="font-semibold">{formatClock(event.time)} · {kindLabel(slot.kind)}</span>
          <span className="text-ink-3">{event.label}</span>
          <a href={`#slot-${slot.id}`} className="text-blue-700 hover:underline">Manage slot</a>
        </li>;
      })}</ul> : <p className="mt-2 text-[14px] text-ink-3">No slots scheduled for this date.</p>}
    </div>
  </section>;
}

export function SchedulingWorkspace({ clubs, selectedClubId, selectedApplicationId, today }: { clubs: SchedulingClub[]; selectedClubId: string; selectedApplicationId: string; today: string }) {
  return <main className="mx-auto max-w-5xl px-4 py-8 md:px-8"><p className="eyebrow">CLUB PORTAL</p><h1 className="h1 mt-2">Scheduling</h1><p className="mt-2 text-ink-3">Assign meetings, offer booking slots, and manage interview staffing.</p>
    {clubs.map((club) => <section key={club.id} className="mt-8"><h2 className="h2">{club.name}</h2><ClubCalendar club={club} today={today} />
      <div className="mt-4 grid gap-4">{([['assign', 'Assign a time'], ['slot', 'Offer a booking slot'], ['invite', 'Invite to book']] as const).map(([mode, label]) => <details key={mode} open={selectedClubId === club.id && Boolean(selectedApplicationId) && mode === "assign" ? true : undefined} className="rounded-md border border-rule bg-surface p-4"><summary className="cursor-pointer text-[16px] font-bold text-ink">{label}</summary><div className="mt-4 max-w-2xl"><SlotForm club={club} mode={mode} selectedApplicationId={selectedApplicationId} today={today} /></div></details>)}</div>
      <h3 className="h3 mt-8">Scheduled times and slots</h3>
      <div className="mt-3 grid gap-3">{club.slots.length ? club.slots.map((slot) => <article id={`slot-${slot.id}`} key={slot.id} className="rounded-md border border-rule bg-surface p-4">
        <p className="font-semibold">{kindLabel(slot.kind)} · {new Date(slot.startsAt).toLocaleString("en-US", { timeZone: "America/Los_Angeles", dateStyle: "medium", timeStyle: "short" })} PT</p>
        <p className="meta mt-1 text-ink-3">{slot.applicant ? `Assigned to ${slot.applicant}` : slot.bookable ? "Booking slot" : "Assigned time"}{slot.location ? ` · ${slot.location}` : ""}</p>
        <DeleteSlotButton clubId={club.id} slotId={slot.id} />
        <details className="mt-3"><summary className="cursor-pointer text-[14px] text-blue-700">Manage staffing and private notes</summary><div className="mt-3"><ActionPanel action={updateInterviewStaffing} submitLabel="Save staffing"><input type="hidden" name="clubId" value={club.id} /><input type="hidden" name="slotId" value={slot.id} /><Staffing officers={club.officers} selected={slot.officerIds} /><InterviewNotes initial={slot.notes} suggested={[...new Set(club.slots.flatMap((s) => readInterviewNotes(s.notes).names))]} /></ActionPanel></div></details>
      </article>) : <p className="text-ink-3">No times created yet.</p>}</div>
      {club.invitations.length > 0 && <p className="meta mt-4 text-ink-3">Awaiting booking · {club.invitations.map((i) => `${i.name} (${kindLabel(i.kind)})`).join(", ")}</p>}
    </section>)}
  </main>;
}

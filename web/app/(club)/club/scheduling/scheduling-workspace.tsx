"use client";

import { useState } from "react";
import { readInterviewNotes, writeInterviewNotes } from "@/lib/interview-notes";
import { ActionPanel } from "@/components/applications/ActionPanel";
import { saveInterviewSlot, updateInterviewStaffing } from "@/app/(app)/actions/recruitment";

type Person = { id: string; name: string };
type Slot = { id: string; kind: string; startsAt: string; endsAt: string; location: string; bookable: boolean; officerIds: string[]; notes: string; applicant: string | null };
export type SchedulingClub = { id: string; name: string; applicants: Person[]; officers: Person[]; slots: Slot[]; invitations: { id: string; kind: string; name: string }[] };
const kindLabel = (kind: string) => kind === "coffee_chat" ? "Coffee chat" : "Interview";
const field = "h-10 w-full rounded-sm border border-rule-strong bg-surface px-3 text-[14px] text-ink";

function Staffing({ officers, selected = [] }: { officers: Person[]; selected?: string[] }) {
  return <details className="rounded-sm border border-rule p-3"><summary className="cursor-pointer text-[14px] font-medium">Interview officers {selected.length ? `(${selected.length} assigned)` : "· choose one or more"}</summary>
    <div className="mt-2 grid gap-2">{officers.map((officer) => <label key={officer.id} className="flex items-center gap-2 text-[14px]"><input type="checkbox" name="officerId" value={officer.id} defaultChecked={selected.includes(officer.id)} />{officer.name}</label>)}</div>
  </details>;
}

function InterviewNotes({ initial = "", suggested = [] }: { initial?: string; suggested?: string[] }) {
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
  return <div className="grid gap-2">
    <label className="text-[14px] font-medium">Add an interview officer by name</label>
    <div className="flex gap-2"><input aria-label="Interview officer name" value={draft} maxLength={100} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(draft); } }} className={field} placeholder="Officer name" />
      <button type="button" className="rounded-sm border border-rule px-3 text-[14px]" disabled={!draft.trim()} onClick={() => add(draft)}>Add</button></div>
    {suggested.filter((name) => !names.includes(name)).length > 0 && <select aria-label="Reuse an interview officer name" value="" className={field} onChange={(e) => add(e.target.value)}><option value="">Choose a previously added name</option>{suggested.filter((name) => !names.includes(name)).map((name) => <option key={name} value={name}>{name}</option>)}</select>}
    {names.map((name) => <div key={name} className="flex items-center justify-between gap-2 text-[14px]"><span>{name}</span><button type="button" className="text-blue-700" onClick={() => setNames(names.filter((n) => n !== name))}>Remove</button></div>)}
    <label className="grid gap-1 text-[14px]">Internal officer notes<textarea value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={Math.max(0, 2000 - writeInterviewNotes(names, "").length)} className="rounded-sm border border-rule p-3" /></label>
    <input type="hidden" name="privateNotes" value={writeInterviewNotes(names, notes)} />
    <p className="meta text-ink-3">Names are for internal scheduling and do not create accounts.</p>
  </div>;
}

function SlotForm({ club, mode, selectedApplicationId }: { club: SchedulingClub; mode: "slot" | "assign" | "invite"; selectedApplicationId: string }) {
  return <ActionPanel action={saveInterviewSlot} submitLabel={mode === "slot" ? "Create slot" : mode === "assign" ? "Assign time" : "Invite to book"} success="Scheduling updated." localDates>
    <input type="hidden" name="clubId" value={club.id} /><input type="hidden" name="mode" value={mode} />
    {mode !== "slot" && <label className="grid gap-1 text-[14px]">Applicant<select name="applicationId" required defaultValue={club.applicants.some((a) => a.id === selectedApplicationId) ? selectedApplicationId : ""} className={field}><option value="">Choose applicant</option>{club.applicants.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>}
    <label className="grid gap-1 text-[14px]">Meeting type<select name="kind" className={field}><option value="coffee_chat">Coffee chat</option><option value="interview">Interview</option></select></label>
    {mode !== "invite" && <>
      <div className="grid gap-3 sm:grid-cols-2"><label className="grid gap-1 text-[14px]">Start<input type="datetime-local" required name="startsAt" className={field} /></label><label className="grid gap-1 text-[14px]">End<input type="datetime-local" required name="endsAt" className={field} /></label></div>
      <p className="meta text-ink-3">Times use your device’s time zone.</p>
      <label className="grid gap-1 text-[14px]">Location or meeting link<input name="location" maxLength={300} className={field} /></label>
      <label className="grid gap-1 text-[14px]">Notes for applicant<textarea name="publicNotes" maxLength={2000} className="rounded-sm border border-rule p-3" /></label>
      <Staffing officers={club.officers} />
      <InterviewNotes suggested={[...new Set(club.slots.flatMap((s) => readInterviewNotes(s.notes).names))]} />
    </>}
  </ActionPanel>;
}

export function SchedulingWorkspace({ clubs, selectedClubId, selectedApplicationId }: { clubs: SchedulingClub[]; selectedClubId: string; selectedApplicationId: string }) {
  return <main className="mx-auto max-w-5xl px-4 py-8 md:px-8"><p className="eyebrow">CLUB PORTAL</p><h1 className="h1 mt-2">Scheduling</h1><p className="mt-2 text-ink-3">Assign meetings, offer booking slots, and manage interview staffing.</p>
    {clubs.map((club) => <section key={club.id} className="mt-8"><h2 className="h2">{club.name}</h2>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">{([['assign', 'Assign a time'], ['slot', 'Offer a booking slot'], ['invite', 'Invite to book']] as const).map(([mode, label]) => <details key={mode} open={selectedClubId === club.id && Boolean(selectedApplicationId) && mode === "assign" ? true : undefined} className="rounded-md border border-rule bg-surface p-4"><summary className="cursor-pointer font-semibold">{label}</summary><div className="mt-4"><SlotForm club={club} mode={mode} selectedApplicationId={selectedApplicationId} /></div></details>)}</div>
      <h3 className="h3 mt-8">Scheduled times and slots</h3>
      <div className="mt-3 grid gap-3">{club.slots.length ? club.slots.map((slot) => <article key={slot.id} className="rounded-md border border-rule bg-surface p-4">
        <p className="font-semibold">{kindLabel(slot.kind)} · {new Date(slot.startsAt).toLocaleString("en-US", { timeZone: "America/Los_Angeles", dateStyle: "medium", timeStyle: "short" })} PT</p>
        <p className="meta mt-1 text-ink-3">{slot.applicant ? `Assigned to ${slot.applicant}` : slot.bookable ? "Booking slot" : "Assigned time"}{slot.location ? ` · ${slot.location}` : ""}</p>
        <details className="mt-3"><summary className="cursor-pointer text-[14px] text-blue-700">Manage staffing and private notes</summary><div className="mt-3"><ActionPanel action={updateInterviewStaffing} submitLabel="Save staffing"><input type="hidden" name="clubId" value={club.id} /><input type="hidden" name="slotId" value={slot.id} /><Staffing officers={club.officers} selected={slot.officerIds} /><InterviewNotes initial={slot.notes} suggested={[...new Set(club.slots.flatMap((s) => readInterviewNotes(s.notes).names))]} /></ActionPanel></div></details>
      </article>) : <p className="text-ink-3">No times created yet.</p>}</div>
      {club.invitations.length > 0 && <p className="meta mt-4 text-ink-3">Awaiting booking · {club.invitations.map((i) => `${i.name} (${kindLabel(i.kind)})`).join(", ")}</p>}
    </section>)}
  </main>;
}

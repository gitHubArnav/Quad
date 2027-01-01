import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { ActionPanel } from "./ActionPanel";
import { bookInterviewSlot } from "@/app/(app)/actions/recruitment";

function timeLabel(value: string) {
  return `${new Date(value).toLocaleString("en-US", { timeZone: "America/Los_Angeles", dateStyle: "medium", timeStyle: "short" })} PT`;
}

export async function StudentScheduling({ applications, clubNames }: { applications: { id: string; club_id: string }[]; clubNames: Record<string, string> }) {
  const db = await createClient();
  if (!db || !applications.length) return null;
  const { data: bookings } = await db.from("club_interview_bookings").select("id, application_id, kind, slot_id").in("application_id", applications.map((a) => a.id));
  if (!bookings?.length) return null;
  const clubIds = [...new Set(applications.map((a) => a.club_id))];
  const slotIds = bookings.map((b) => String(b.slot_id ?? "")).filter(Boolean);
  const [{ data: offered }, assignedResult] = await Promise.all([
    db.from("club_interview_slots").select("id, club_id, kind, starts_at, ends_at, location, public_notes").in("club_id", clubIds).eq("bookable", true).gt("starts_at", new Date().toISOString()).order("starts_at"),
    slotIds.length ? db.from("club_interview_slots").select("id, club_id, kind, starts_at, ends_at, location, public_notes").in("id", slotIds) : Promise.resolve({ data: [] }),
  ]);
  const admin = createAdminClient();
  const offeredIds = (offered ?? []).map((s) => String(s.id));
  const { data: taken } = admin && offeredIds.length ? await admin.from("club_interview_bookings").select("slot_id").in("slot_id", offeredIds) : { data: [] };
  const takenIds = new Set((taken ?? []).map((b) => String(b.slot_id)));
  return <section className="mt-10"><h2 className="h2">Coffee chats and interviews</h2><div className="mt-4 grid gap-3">{bookings.map((booking) => {
    const app = applications.find((a) => a.id === booking.application_id);
    if (!app) return null;
    const slot = (assignedResult.data ?? []).find((s) => s.id === booking.slot_id);
    const options = (offered ?? []).filter((s) => s.club_id === app.club_id && s.kind === booking.kind && !takenIds.has(String(s.id)));
    return <article key={String(booking.id)} className="rounded-md border border-rule bg-surface p-5"><p className="eyebrow">{clubNames[app.club_id] ?? "Club"}</p><h3 className="h3 mt-1">{booking.kind === "coffee_chat" ? "Coffee chat" : "Interview"}</h3>
      {slot ? <><p className="mt-2 font-medium">{timeLabel(String(slot.starts_at))}</p>{slot.location && <p className="meta mt-1 break-all text-ink-3">{String(slot.location)}</p>}{slot.public_notes && <p className="mt-2 whitespace-pre-wrap text-[14px] text-ink-2">{String(slot.public_notes)}</p>}</> : <>
        <p className="meta mt-1 text-ink-3">Choose an available time offered by the club.</p>
        {options.length ? <div className="mt-3"><ActionPanel action={bookInterviewSlot} submitLabel="Book time" success="Time booked."><input type="hidden" name="bookingId" value={String(booking.id)} /><select name="slotId" required aria-label="Available times" className="h-10 rounded-sm border border-rule px-3"><option value="">Choose a time</option>{options.map((s) => <option key={String(s.id)} value={String(s.id)}>{timeLabel(String(s.starts_at))}{s.location ? ` · ${s.location}` : ""}</option>)}</select></ActionPanel></div> : <p className="meta mt-2 text-ink-3">No available times yet. Check back for new slots.</p>}
      </>}
    </article>;
  })}</div></section>;
}

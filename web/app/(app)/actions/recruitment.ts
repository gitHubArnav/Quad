"use server";

import { revalidatePath, updateTag } from "next/cache";
import { fail, ok, requireUser } from "@/lib/actions";
import { getClubPortalSession } from "@/lib/data/club-portal";
import { createAdminClient } from "@/lib/supabase/admin";
import { setClubApplicationDecision } from "./applications";
import type { ActionResult } from "@/lib/types";

const PDF = "application/pdf";
const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const uuid = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i;
const text = (form: FormData, key: string, max = 500) => String(form.get(key) ?? "").trim().slice(0, max);
const refreshRecruitment = () => {
  for (const path of ["/club", "/club/scheduling", "/club/applications", "/club/applications/questions", "/applications", "/tracker", "/profile", "/explore", "/for-you"]) revalidatePath(path);
  revalidatePath("/clubs/[slug]", "page");
  revalidatePath("/clubs/[slug]/apply", "page");
};

/** Let an assigned club officer override the date-based application window. */
export async function setApplicationsOpenOverride(form: FormData): Promise<ActionResult> {
  const portal = await getClubPortalSession();
  const clubId = text(form, "clubId", 120);
  const raw = text(form, "applicationsOpenOverride", 10);
  if (!portal || !portal.clubIds.includes(clubId)) return fail("This club is unavailable.");
  if (raw !== "true" && raw !== "false" && raw !== "schedule") return fail("Choose whether applications should be open or closed.");
  const applicationsOpenOverride = raw === "schedule" ? null : raw === "true";
  const { data, error } = await portal.supabase.rpc("set_club_application_open_override", { p_club_id: clubId, p_open: applicationsOpenOverride });
  if (error || data !== true) {
    if (error && ["PGRST202", "42883"].includes(String(error.code))) return fail("Application controls need a database update. Ask your Quad administrator to apply the latest migration.");
    return fail("Couldn’t update application availability. Refresh and try again.");
  }
  updateTag("clubs");
  updateTag(`club:${clubId}`);
  refreshRecruitment();
  return ok(null);
}

export async function saveRecruitmentTrack(form: FormData): Promise<ActionResult> {
  const portal = await getClubPortalSession();
  const clubId = text(form, "clubId", 120), name = text(form, "name", 80), id = text(form, "id", 40);
  if (!portal || !portal.clubIds.includes(clubId)) return fail("This club is unavailable.");
  if (!name || (id && !uuid.test(id))) return fail("Enter a track name.");
  const values = { club_id: clubId, name, published: form.get("published") === "on" };
  const result = id
    ? await portal.supabase.from("club_recruitment_tracks").update(values).eq("id", id).eq("club_id", clubId)
    : await portal.supabase.from("club_recruitment_tracks").insert(values);
  if (result.error) return fail("Couldn’t save the track. Check that its name is unique.");
  refreshRecruitment();
  return ok(null);
}

export async function deleteRecruitmentTrack(form: FormData): Promise<ActionResult> {
  const portal = await getClubPortalSession();
  const clubId = text(form, "clubId", 120), id = text(form, "id", 40);
  if (!portal || !portal.clubIds.includes(clubId)) return fail("This club is unavailable.");
  if (!uuid.test(id)) return fail("This track is unavailable.");
  const client = portal.supabase as unknown as { rpc: (name: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: { code?: string } | null }> };
  const { data, error } = await client.rpc("delete_club_recruitment_track", { p_club_id: clubId, p_track_id: id });
  if (error || data !== true) {
    if (error && ["PGRST202", "42883"].includes(String(error.code))) return fail("Track deletion needs a database update. Ask your Quad administrator to apply the latest migration.");
    return fail("Couldn’t delete this track. Refresh and try again.");
  }
  updateTag("clubs");
  updateTag(`club:${clubId}`);
  refreshRecruitment();
  return ok(null);
}

export async function saveInterviewSlot(form: FormData): Promise<ActionResult> {
  const portal = await getClubPortalSession();
  const clubId = text(form, "clubId", 120), kind = text(form, "kind"), applicationId = text(form, "applicationId", 40);
  if (!portal || !portal.clubIds.includes(clubId)) return fail("This club is unavailable.");
  if (kind !== "coffee_chat" && kind !== "interview") return fail("Choose a meeting type.");
  const mode = text(form, "mode"), starts = Date.parse(text(form, "startsAt")), ends = Date.parse(text(form, "endsAt"));
  if (mode !== "slot" && mode !== "assign" && mode !== "invite") return fail("Choose a scheduling action.");
  const officerIds = [...new Set(form.getAll("officerId").map(String).filter(Boolean))];
  const { data: officers } = await (createAdminClient() ?? portal.supabase).from("club_admins").select("user_id").eq("club_id", clubId);
  if (officerIds.some((id) => !officers?.some((o) => String(o.user_id) === id))) return fail("Choose officers from this club.");
  if (mode === "invite") {
    if (!uuid.test(applicationId)) return fail("Choose an applicant.");
    const { data: app } = await portal.supabase.from("club_applications").select("id").eq("id", applicationId).eq("club_id", clubId).eq("status", "submitted").maybeSingle();
    if (!app) return fail("Application unavailable.");
    const client = portal.supabase as unknown as { rpc: (name: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: { code?: string; message?: string } | null }> };
    const { data, error } = await client.rpc("save_club_interview_booking", { p_club_id: clubId, p_application_id: applicationId, p_kind: kind, p_slot_id: null });
    if (error || data !== "invited") return fail(error?.message?.includes("already assigned") ? "This applicant already has an assigned time. Remove or change that time first." : "Couldn’t send the booking invitation. Refresh and try again.");
  } else {
    if (!["slot", "assign"].includes(mode) || !Number.isFinite(starts) || !Number.isFinite(ends) || ends <= starts) return fail("Choose a valid start and end time.");
    if (mode === "assign") {
      const { data: app } = await portal.supabase.from("club_applications").select("id").eq("id", applicationId).eq("club_id", clubId).eq("status", "submitted").maybeSingle();
      if (!app) return fail("Choose a submitted application.");
    }
    const { data: slot, error } = await portal.supabase.from("club_interview_slots").insert({ club_id: clubId, kind, starts_at: new Date(starts).toISOString(), ends_at: new Date(ends).toISOString(), location: text(form, "location", 300), public_notes: text(form, "publicNotes", 2000), bookable: mode === "slot" }).select("id").single();
    if (error || !slot) {
      if (error && ["PGRST205", "42P01", "PGRST204"].includes(String(error.code))) {
        return fail("Scheduling setup is incomplete. Ask your Quad administrator to apply the recruitment scheduling update.");
      }
      return fail("Couldn’t create the time slot. Please try again.");
    }
    const staffing = await portal.supabase.from("club_interview_staffing").insert({ slot_id: slot.id, officer_ids: officerIds, notes: text(form, "privateNotes", 2000) });
    if (staffing.error) { await portal.supabase.from("club_interview_slots").delete().eq("id", slot.id); return fail("Couldn’t save interview staffing."); }
    if (mode === "assign") {
      const client = portal.supabase as unknown as { rpc: (name: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: { code?: string; message?: string } | null }> };
      const { data, error } = await client.rpc("save_club_interview_booking", { p_club_id: clubId, p_application_id: applicationId, p_kind: kind, p_slot_id: slot.id });
      if (error || data !== "assigned") {
        await portal.supabase.from("club_interview_slots").delete().eq("id", slot.id);
        return fail(error?.message?.includes("already assigned") ? "That time is already assigned to another applicant. Choose another time." : "Couldn’t assign this time. Refresh and try again.");
      }
    }
  }
  if (mode === "assign" || mode === "invite") {
    const update = new FormData(); update.set("applicationId", applicationId); update.set("reviewStatus", kind);
    const result = await setClubApplicationDecision({ ok: true, data: { saved: false, reviewStatus: "", changed: false } }, update);
    if (!result.ok) { refreshRecruitment(); return fail("Time saved, but the application stage couldn’t be updated."); }
  }
  refreshRecruitment();
  return ok(null);
}

export async function bookInterviewSlot(form: FormData): Promise<ActionResult> {
  const session = await requireUser();
  if ("error" in session) return fail(session.error);
  const bookingId = text(form, "bookingId", 40), slotId = text(form, "slotId", 40);
  if (!uuid.test(bookingId) || !uuid.test(slotId)) return fail("Choose a valid time.");
  const { data: booking } = await session.supabase.from("club_interview_bookings").select("id, kind, application_id, club_applications!inner(user_id, club_id, status)").eq("id", bookingId).maybeSingle();
  const app = booking?.club_applications as unknown as { user_id: string; club_id: string; status: string } | undefined;
  if (!booking || !app || app.user_id !== session.user.id || app.status !== "submitted") return fail("This invitation is unavailable.");
  const { data: slot } = await session.supabase.from("club_interview_slots").select("id").eq("id", slotId).eq("club_id", app.club_id).eq("kind", booking.kind).eq("bookable", true).gt("starts_at", new Date().toISOString()).maybeSingle();
  if (!slot) return fail("This time is no longer available.");
  // The unique slot constraint prevents two applicants taking the same time.
  // Students request a booking through the server after confirming ownership.
  const { error } = await session.supabase.from("club_interview_bookings").update({ slot_id: slotId }).eq("id", bookingId);
  if (error) return fail("This time couldn’t be booked. It may already be taken.");
  refreshRecruitment();
  return ok(null);
}

export async function updateInterviewStaffing(form: FormData): Promise<ActionResult> {
  const portal = await getClubPortalSession();
  const clubId = text(form, "clubId", 120), slotId = text(form, "slotId", 40);
  if (!portal || !portal.clubIds.includes(clubId) || !uuid.test(slotId)) return fail("Slot unavailable.");
  const [{ data: slot }, { data: officers }] = await Promise.all([
    portal.supabase.from("club_interview_slots").select("id").eq("id", slotId).eq("club_id", clubId).maybeSingle(),
    (createAdminClient() ?? portal.supabase).from("club_admins").select("user_id").eq("club_id", clubId),
  ]);
  const ids = [...new Set(form.getAll("officerId").map(String))];
  if (!slot || ids.some((id) => !officers?.some((o) => String(o.user_id) === id))) return fail("Choose officers from this club.");
  const { error } = await portal.supabase.from("club_interview_staffing").upsert({ slot_id: slotId, officer_ids: ids, notes: text(form, "privateNotes", 2000) });
  if (error) return fail("Couldn’t save staffing.");
  refreshRecruitment();
  return ok(null);
}

export async function deleteInterviewSlot(form: FormData): Promise<ActionResult> {
  const portal = await getClubPortalSession();
  const clubId = text(form, "clubId", 120), slotId = text(form, "slotId", 40);
  if (!portal || !portal.clubIds.includes(clubId) || !uuid.test(slotId)) return fail("Slot unavailable.");
  const client = portal.supabase as unknown as { rpc: (name: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: { code?: string; message?: string } | null }> };
  const { data, error } = await client.rpc("delete_club_interview_slot", { p_club_id: clubId, p_slot_id: slotId });
  if (error || data !== true) {
    if (error && ["PGRST202", "42883"].includes(String(error.code))) return fail("Event deletion needs a database update. Ask your Quad administrator to apply the latest migration.");
    return fail("Couldn’t delete this scheduled event. Refresh and try again.");
  }
  refreshRecruitment();
  return ok(null);
}

export async function registerResumeDocument(form: FormData): Promise<ActionResult<{ id: string }>> {
  const session = await requireUser();
  if ("error" in session) return fail(session.error);
  const path = text(form, "path", 200), name = text(form, "name", 100);
  const extension = path.endsWith(".pdf") ? "pdf" : path.endsWith(".docx") ? "docx" : "";
  if (!name || !extension || !path.startsWith(`${session.user.id}/`) || !uuid.test(path.split("/")[1]?.replace(/\.(pdf|docx)$/, "") ?? "")) return fail("Invalid resume file.");
  const { data: existing } = await session.supabase.from("student_resume_documents").select("id").eq("user_id", session.user.id).limit(1);
  const { data: document, error } = await session.supabase.from("student_resume_documents").insert({ user_id: session.user.id, name, storage_path: path, content_type: extension === "pdf" ? PDF : DOCX, is_default: !existing?.length }).select("id").single();
  if (error || !document) return fail("Couldn’t save this resume.");
  refreshRecruitment();
  revalidatePath("/documents");
  return ok({ id: String(document.id) });
}

export async function manageResumeDocument(form: FormData): Promise<ActionResult> {
  const session = await requireUser();
  if ("error" in session) return fail(session.error);
  const id = text(form, "id", 40), intent = text(form, "intent", 20);
  if (!uuid.test(id)) return fail("Resume unavailable.");
  const { data: doc } = await session.supabase.from("student_resume_documents").select("storage_path").eq("id", id).eq("user_id", session.user.id).maybeSingle();
  if (!doc) return fail("Resume unavailable.");
  if (intent === "default") {
    await session.supabase.from("student_resume_documents").update({ is_default: false }).eq("user_id", session.user.id);
    const { error } = await session.supabase.from("student_resume_documents").update({ is_default: true }).eq("id", id).eq("user_id", session.user.id);
    if (error) return fail("Couldn’t set the default resume.");
  } else if (intent === "delete") {
    const { error } = await session.supabase.from("student_resume_documents").delete().eq("id", id).eq("user_id", session.user.id);
    if (error) return fail("Couldn’t remove this resume.");
    await session.supabase.storage.from("student-documents").remove([String(doc.storage_path)]);
  } else return fail("Choose a valid action.");
  refreshRecruitment();
  return ok(null);
}

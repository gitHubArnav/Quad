import { pacificParts } from "@/lib/scheduling-calendar";
import { currentTime } from "@/lib/dates";
import { redirect } from "next/navigation";
import { getClubPortalSession } from "@/lib/data/club-portal";
import { createAdminClient } from "@/lib/supabase/admin";
import { SchedulingWorkspace, type SchedulingClub } from "./scheduling-workspace";

export default async function SchedulingPage({ searchParams }: { searchParams: Promise<{ clubId?: string; applicationId?: string }> }) {
  const { clubId, applicationId } = await searchParams;
  const portal = await getClubPortalSession();
  if (!portal) redirect("/club-login?next=%2Fclub%2Fscheduling");
  const { supabase, clubIds } = portal;
  if (!clubIds.length) return null;
  const directory = createAdminClient() ?? supabase;
  const [{ data: clubs }, { data: apps }, { data: slots }, { data: staff }] = await Promise.all([
    supabase.from("clubs").select("id, name").in("id", clubIds),
    supabase.from("club_applications").select("id, club_id, user_id").in("club_id", clubIds).eq("status", "submitted"),
    supabase.from("club_interview_slots").select("id, club_id, kind, starts_at, ends_at, location, bookable").in("club_id", clubIds).order("starts_at"),
    directory.from("club_admins").select("club_id, user_id").in("club_id", clubIds),
  ]);
  const slotIds = (slots ?? []).map((s) => String(s.id));
  const appIds = (apps ?? []).map((a) => String(a.id));
  const userIds = [...new Set([...(apps ?? []).map((a) => String(a.user_id)), ...(staff ?? []).map((a) => String(a.user_id))])];
  const [{ data: profiles }, { data: staffing }, { data: bookings }] = await Promise.all([
    userIds.length ? supabase.from("profiles").select("id, display_name, email").in("id", userIds) : Promise.resolve({ data: [] }),
    slotIds.length ? supabase.from("club_interview_staffing").select("slot_id, officer_ids, notes").in("slot_id", slotIds) : Promise.resolve({ data: [] }),
    appIds.length ? supabase.from("club_interview_bookings").select("id, application_id, kind, slot_id").in("application_id", appIds) : Promise.resolve({ data: [] }),
  ]);
  const names = new Map((profiles ?? []).map((p) => [String(p.id), String(p.display_name && p.email ? `${p.display_name} · ${p.email}` : p.display_name || p.email || "Member")]));
  const data: SchedulingClub[] = (clubs ?? []).map((club) => ({
    id: String(club.id), name: String(club.name),
    applicants: (apps ?? []).filter((a) => a.club_id === club.id).map((a) => ({ id: String(a.id), name: names.get(String(a.user_id)) ?? "Applicant" })),
    officers: (staff ?? []).filter((a) => a.club_id === club.id).map((a) => ({ id: String(a.user_id), name: names.get(String(a.user_id)) ?? "Officer" })),
    slots: (slots ?? []).filter((s) => s.club_id === club.id).map((s) => {
      const info = (staffing ?? []).find((item) => item.slot_id === s.id);
      const booking = (bookings ?? []).find((b) => b.slot_id === s.id);
      const applicant = (apps ?? []).find((a) => a.id === booking?.application_id);
      return { id: String(s.id), kind: String(s.kind), startsAt: String(s.starts_at), endsAt: String(s.ends_at), location: String(s.location), bookable: Boolean(s.bookable), officerIds: (info?.officer_ids ?? []).map(String), notes: String(info?.notes ?? ""), applicant: applicant ? names.get(String(applicant.user_id)) ?? "Applicant" : null };
    }),
    invitations: (bookings ?? []).filter((b) => !b.slot_id && (apps ?? []).some((a) => a.id === b.application_id && a.club_id === club.id)).map((b) => ({ id: String(b.id), kind: String(b.kind), name: names.get(String((apps ?? []).find((a) => a.id === b.application_id)?.user_id)) ?? "Applicant" })),
  }));
  return <SchedulingWorkspace today={pacificParts(new Date(currentTime())).day} clubs={data} selectedClubId={String(clubId ?? "")} selectedApplicationId={String(applicationId ?? "")} />;
}

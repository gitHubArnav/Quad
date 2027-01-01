import { redirect } from "next/navigation";
import Link from "next/link";
import { PageContainer, PageHeader } from "@/components/quad/PageHeader";
import { getClubPortalSession } from "@/lib/data/club-portal";
import { createAdminClient } from "@/lib/supabase/admin";
import { OfficerAccess } from "./officer-access";

export const metadata = { title: "Club settings" };

export default async function ClubSettingsPage() {
  const portal = await getClubPortalSession();
  if (!portal) redirect("/club-login");
  if ((portal.assignmentError && !portal.isPlatformAdmin) || !portal.clubIds.length) redirect("/for-you");
  const admin = createAdminClient();
  const [{ data: clubRows }, { data: assignments }, { data: invites }] = await Promise.all([
    portal.supabase.from("clubs").select("id, name").in("id", portal.clubIds).order("name"),
    admin ? admin.from("club_admins").select("club_id, user_id").in("club_id", portal.clubIds) : Promise.resolve({ data: [] }),
    admin ? admin.from("club_officer_invites").select("club_id, email").in("club_id", portal.clubIds) : Promise.resolve({ data: [] }),
  ]);
  const officerIds = [...new Set((assignments ?? []).map((row) => String(row.user_id)))];
  const { data: profiles } = admin && officerIds.length ? await admin.from("profiles").select("id, email, display_name").in("id", officerIds) : { data: [] };
  const profileById = new Map((profiles ?? []).map((profile) => [String(profile.id), profile]));
  const clubs = (clubRows ?? []).map((club) => ({
    id: String(club.id),
    name: String(club.name),
    officers: (assignments ?? []).filter((assignment) => String(assignment.club_id) === String(club.id)).map((assignment) => {
      const profile = profileById.get(String(assignment.user_id));
      return { id: String(assignment.user_id), email: String(profile?.email ?? ""), name: String(profile?.display_name || profile?.email || "Club officer") };
    }),
    invites: (invites ?? []).filter((invite) => String(invite.club_id) === String(club.id)).map((invite) => ({ email: String(invite.email) })),
  }));
  return <PageContainer className="max-w-[760px]"><PageHeader title="Club settings" meta="Manage your club workspace." />
    <section className="grid gap-3">
      <article className="rounded-md border border-rule bg-surface p-5"><h2 className="text-base font-bold text-ink">Club account</h2><p className="mt-1 text-sm text-ink-3">Signed in as {portal.user.email ?? "club officer"}.</p></article>
      <Link href="/club/profile" className="rounded-md border border-rule bg-surface p-5 hover:bg-surface-hover"><h2 className="text-base font-bold text-ink">Public club profile</h2><p className="mt-1 text-sm text-ink-3">Update the description, About section, and links shown on Explore.</p></Link>
      <Link href="/club/appearance" className="rounded-md border border-rule bg-surface p-5 hover:bg-surface-hover"><h2 className="text-base font-bold text-ink">Appearance</h2><p className="mt-1 text-sm text-ink-3">Set the theme, font, and text size for this device.</p></Link>
    </section>
    <div className="mt-8"><h2 className="h3 mb-3">Officer access</h2><p className="mb-4 text-sm text-ink-3">Add officers by email. They can sign in with a one-time code at Club sign in. Access is limited to the club shown on each card.</p><OfficerAccess clubs={clubs} currentUserId={portal.user.id} /></div>
  </PageContainer>;
}

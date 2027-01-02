import { redirect } from "next/navigation";
import { PageContainer, PageHeader } from "@/components/quad/PageHeader";
import { getClubPortalSession } from "@/lib/data/club-portal";
import { OfficerAccess } from "./officer-access";

export const metadata = { title: "Admin access" };

export default async function ClubSettingsPage() {
  const portal = await getClubPortalSession();
  if (!portal) redirect("/club-login");
  if ((portal.assignmentError && !portal.isPlatformAdmin) || !portal.clubIds.length) redirect("/for-you");
  const [{ data: clubRows }, { data: accessRows, error: accessError }] = await Promise.all([
    portal.supabase.from("clubs").select("id, name").in("id", portal.clubIds).order("name"),
    (portal.supabase as unknown as { rpc: (name: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: { code?: string } | null }> }).rpc("get_club_officer_access", { p_club_ids: portal.clubIds }),
  ]);
  const access = (accessRows ?? []) as { club_id: string; user_id: string | null; email: string | null; display_name: string | null; is_invite: boolean }[];
  const clubs = (clubRows ?? []).map((club) => ({
    id: String(club.id),
    name: String(club.name),
    officers: access.filter((row) => String(row.club_id) === String(club.id) && !row.is_invite && row.user_id).map((row) => ({ id: String(row.user_id), email: String(row.email ?? ""), name: String(row.display_name || row.email || "Club officer") })),
    invites: access.filter((row) => String(row.club_id) === String(club.id) && row.is_invite).map((row) => ({ email: String(row.email ?? "") })),
  }));
  return <PageContainer className="max-w-[760px]"><PageHeader title="Admin access" meta="Add and manage who can access each club workspace." />
    <div className="mt-6"><p className="mb-4 text-sm text-ink-3">Add an officer by email. They can sign in with a one-time code at Club sign in. Access is limited to the club shown on each card.</p>{accessError && <p role="alert" className="mb-4 text-sm text-danger-700">Couldn’t load club admin access. Refresh the page or ask your Quad administrator to apply the latest migration.</p>}<OfficerAccess clubs={clubs} currentUserId={portal.user.id} /></div>
  </PageContainer>;
}

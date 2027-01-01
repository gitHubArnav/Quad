import { redirect } from "next/navigation";
import { PageContainer, PageHeader } from "@/components/quad/PageHeader";
import { getClubPortalSession } from "@/lib/data/club-portal";
import { createAdminClient } from "@/lib/supabase/admin";
import { ClubProfileEditor, type ClubProfileDraft } from "./profile-editor";

export const metadata = { title: "Club profile" };

export default async function ClubProfilePage() {
  const portal = await getClubPortalSession();
  if (!portal) redirect("/club-login");
  if (portal.assignmentError || !portal.clubIds.length) redirect("/for-you");
  const admin = createAdminClient();
  if (!admin) return <PageContainer className="max-w-[900px]"><PageHeader title="Club profile" /><p className="rounded-md border border-rule bg-surface p-5 text-ink-3">Club profile editing isn’t configured on this server.</p></PageContainer>;
  const { data } = await admin.from("clubs").select("id, name, slug, short_description, about, website_url, instagram_url, linkedin_url").in("id", portal.clubIds).order("name");
  const clubs: ClubProfileDraft[] = (data ?? []).map((club) => ({
    id: String(club.id), name: String(club.name), slug: String(club.slug),
    shortDescription: String(club.short_description ?? ""), about: String(club.about ?? ""),
    websiteUrl: String(club.website_url ?? ""), instagramUrl: String(club.instagram_url ?? ""), linkedinUrl: String(club.linkedin_url ?? ""),
  }));
  return <PageContainer className="max-w-[900px]"><PageHeader title="Club profile" meta="Edit the public profile students see on Explore." /><ClubProfileEditor clubs={clubs} /></PageContainer>;
}

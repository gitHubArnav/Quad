import { redirect } from "next/navigation";
import { getClubPortalSession } from "@/lib/data/club-portal";
import { isEmailConfigured } from "@/lib/env";
import { ClubPostsManager, type ManagedPost, type OfficerClub } from "./posts-manager";

export default async function ClubPostsPage() {
  const portal = await getClubPortalSession();
  if (!portal) redirect("/club-login");
  const { supabase, clubIds: ids } = portal;
  if (!ids.length) return <main className="mx-auto max-w-3xl py-12"><p className="eyebrow">CLUB PORTAL</p><h1 className="h1 mt-2">Updates</h1><p className="mt-3 text-ink-3">No club has been assigned to this account yet. Ask a Quad admin to invite you.</p></main>;
  const [{ data: clubs }, { data: rows }] = await Promise.all([
    supabase.from("clubs").select("id, name, slug, category, logo_url").in("id", ids).order("name"),
    supabase.from("club_posts").select("id, club_id, title, body, image_url, link_url, published_at, event_at, expires_at, is_featured, status, is_published").in("club_id", ids).order("updated_at", { ascending: false }),
  ]);
  const officerClubs = (clubs ?? []).map((club) => ({ id: String(club.id), name: String(club.name), slug: String(club.slug), category: String(club.category ?? ""), logoUrl: (club.logo_url as string | null) ?? null })) as OfficerClub[];
  const byId = new Map(officerClubs.map((club) => [club.id, club]));
  const posts: ManagedPost[] = (rows ?? []).flatMap((row) => {
    const club = byId.get(String(row.club_id));
    return club ? [{ id: String(row.id), clubId: String(row.club_id), clubName: club.name, clubSlug: club.slug, clubCategory: club.category, clubLogoUrl: club.logoUrl, title: String(row.title), body: String(row.body), imageUrl: (row.image_url as string | null) ?? null, linkUrl: (row.link_url as string | null) ?? null, publishedAt: String(row.published_at), eventAt: (row.event_at as string | null) ?? null, expiresAt: (row.expires_at as string | null) ?? null, isFeatured: Boolean(row.is_featured), status: row.status === "published" || row.is_published ? "published" : "draft" }] : [];
  });
  return <ClubPostsManager clubs={officerClubs} posts={posts} emailConfigured={isEmailConfigured()} />;
}

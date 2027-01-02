import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageContainer, PageHeader } from "@/components/quad/PageHeader";
import { PostFeed } from "@/components/posts/PostFeed";
import { createClient } from "@/lib/supabase/server";
import { getStudentClubPosts } from "@/lib/data/clubs";

export const metadata: Metadata = { title: "Updates" };

export default async function PostsPage({ searchParams }: { searchParams: Promise<{ club?: string }> }) {
  const params = await searchParams;
  const supabase = await createClient();
  if (!supabase) redirect("/login?next=%2Fposts");
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=%2Fposts");
  const [{ data: tracked }, { data: applied }, posts] = await Promise.all([
    supabase.from("tracker_entries").select("club_id").eq("user_id", user.id),
    supabase.from("club_applications").select("club_id").eq("user_id", user.id).eq("status", "submitted"),
    getStudentClubPosts(user.id),
  ]);
  const clubIds = new Set([...(tracked ?? []), ...(applied ?? [])].map((row) => String(row.club_id)));
  const { data: clubRows } = clubIds.size ? await supabase.from("clubs").select("id, name").in("id", [...clubIds]).order("name") : { data: [] };
  const filtered = params.club ? posts.filter((post) => post.clubId === params.club) : posts;
  return <PageContainer><PageHeader title="Updates" meta="Updates from clubs you track or have applied to" /><PostFeed posts={filtered} clubs={(clubRows ?? []).map((club) => ({ id: String(club.id), name: String(club.name) }))} hasConnections={clubIds.size > 0} selectedClub={params.club ?? ""} /></PageContainer>;
}

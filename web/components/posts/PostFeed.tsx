"use client";

import { useRouter } from "next/navigation";
import { PostCard } from "@/components/posts/PostCard";
import type { TrackedClubPost } from "@/lib/types";

export function PostFeed({ posts, clubs, hasConnections, selectedClub }: { posts: TrackedClubPost[]; clubs: { id: string; name: string }[]; hasConnections: boolean; selectedClub: string }) {
  const router = useRouter();
  const uniqueClubs = [...new Map(clubs.map((club) => [club.id, club])).values()].sort((a, b) => a.name.localeCompare(b.name));
  return <div className="mx-auto max-w-2xl">
    {hasConnections && <div className="mb-5"><label htmlFor="posts-club-filter" className="mb-1.5 block text-[13px] font-medium text-ink-2">Filter by club</label><select id="posts-club-filter" value={selectedClub} onChange={(event) => router.replace(event.target.value ? `/posts?club=${encodeURIComponent(event.target.value)}` : "/posts")} className="min-h-11 w-full rounded-sm border border-rule-strong bg-surface px-3 text-[14px] text-ink"><option value="">All tracked and applied clubs</option>{uniqueClubs.map((club) => <option key={club.id} value={club.id}>{club.name}</option>)}</select></div>}
    {!hasConnections ? <div className="rounded-md border border-rule bg-surface p-6"><h2 className="h3">Track clubs to see their updates</h2><p className="mt-2 text-[14px] leading-6 text-ink-3">Updates from clubs you track or have applied to will show up here.</p><a href="/explore" className="mt-4 inline-flex min-h-10 items-center rounded-sm bg-navy-900 px-4 text-[14px] font-semibold text-white hover:bg-navy-800">Explore clubs</a></div> : posts.length ? <div className="grid gap-4">{posts.map((post) => <PostCard key={post.id} post={post} />)}</div> : <div className="rounded-md border border-rule bg-surface p-6"><h2 className="h3">No updates from your clubs yet</h2><p className="mt-2 text-[14px] leading-6 text-ink-3">When a club you track or applied to shares an update, it’ll appear here.</p></div>}
  </div>;
}

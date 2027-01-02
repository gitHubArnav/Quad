import Link from "next/link";
import { PostCard } from "@/components/posts/PostCard";
import type { TrackedClubPost } from "@/lib/types";

export function ClubUpdates({ posts, hasConnections }: { posts: TrackedClubPost[]; hasConnections: boolean }) {
  return <section className="mt-10" aria-labelledby="club-updates-heading"><div className="flex flex-wrap items-end justify-between gap-3"><div><p className="eyebrow">LATEST FROM YOUR CLUBS</p><h2 id="club-updates-heading" className="h2 mt-1">Club updates</h2></div><Link href="/posts" className="text-[14px] font-semibold text-blue-700 hover:underline">View all updates</Link></div>
    {posts.length ? <div className="mt-4 grid gap-4">{posts.slice(0, 3).map((post) => <PostCard key={post.id} post={post} />)}</div> : <p className="mt-4 rounded-md border border-rule bg-surface p-5 text-[14px] text-ink-3">{hasConnections ? "No updates from your clubs yet." : "Track clubs to see their updates here."}</p>}
  </section>;
}

"use client";

import Link from "next/link";
import { CalendarPlus, ExternalLink, Star } from "lucide-react";
import { ClubAvatar } from "@/components/quad/ClubBits";
import { formatDate, formatLongDate } from "@/lib/dates";
import type { TrackedClubPost } from "@/lib/types";

function calendarUrl(post: TrackedClubPost) {
  if (!post.eventAt) return "#";
  const start = new Date(post.eventAt);
  const end = new Date(start.getTime() + 60 * 60_000);
  const stamp = (d: Date) => d.toISOString().replaceAll("-", "").replaceAll(":", "").replace(/\.\d{3}Z$/, "Z");
  const params = new URLSearchParams({ action: "TEMPLATE", text: post.title, dates: `${stamp(start)}/${stamp(end)}`, details: `Event from ${post.clubName} · ${post.clubSlug}` });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function PostCard({ post }: { post: TrackedClubPost }) {
  return (
    <article className={`overflow-hidden rounded-md border border-rule bg-surface ${post.isFeatured ? "ring-1 ring-inset ring-[#D6A528]" : ""}`}>
      {post.imageUrl && <div className="max-h-[380px] overflow-hidden bg-surface-sunken"><img src={post.imageUrl} alt="" loading="lazy" className="max-h-[380px] w-full object-cover" onError={(event) => { event.currentTarget.style.display = "none"; }} /></div>}
      <div className="p-5 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href={`/clubs/${post.clubSlug}`} className="inline-flex min-w-0 items-center gap-3 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700">
            <ClubAvatar name={post.clubName} category={post.clubCategory ?? ""} logoUrl={post.clubLogoUrl} size={40} />
            <span className="min-w-0"><span className="block truncate text-[14px] font-semibold text-ink">{post.clubName}</span><span className="meta block text-ink-3">{post.publishedAt ? formatDate(post.publishedAt) : "Recently posted"}</span></span>
          </Link>
          {post.isFeatured && <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F8EBC2] px-2.5 py-1 text-[12px] font-semibold text-[#6E5200]"><Star size={13} fill="currentColor" aria-hidden="true" />Featured</span>}
        </div>
        <h2 className="h3 mt-4">{post.title}</h2>
        <p className="mt-2 whitespace-pre-wrap break-words text-[15px] leading-6 text-ink-2">{post.body}</p>
        {post.eventAt && <div className="mt-4 flex flex-wrap items-center gap-3 rounded-sm bg-surface-sunken p-3"><p className="text-[14px] font-medium text-ink">Event · {formatLongDate(post.eventAt)}</p><a href={calendarUrl(post)} target="_blank" rel="noreferrer" className="inline-flex min-h-9 items-center gap-2 rounded-sm border border-rule-strong bg-surface px-3 text-[13px] font-semibold text-ink hover:bg-hover-tint"><CalendarPlus size={15} aria-hidden="true" />Add to calendar</a></div>}
        {post.linkUrl && <a href={post.linkUrl} target="_blank" rel="noreferrer" className="mt-4 inline-flex min-h-9 items-center gap-2 text-[14px] font-semibold text-blue-700 hover:underline"><ExternalLink size={15} aria-hidden="true" />More information</a>}
      </div>
    </article>
  );
}

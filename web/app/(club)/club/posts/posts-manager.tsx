"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, Mail, Pencil, Plus, Trash2 } from "lucide-react";
import { deleteOfficerPost, saveOfficerPost, sendClubRecruitmentEmail } from "@/app/(app)/actions/posts";
import { PostCard } from "@/components/posts/PostCard";
import { Button } from "@/components/ui/Button";
import { PageContainer, PageHeader } from "@/components/quad/PageHeader";
import { useToast } from "@/components/ui/Toast";
import type { TrackedClubPost } from "@/lib/types";

export type OfficerClub = { id: string; name: string; slug: string; category: string; logoUrl: string | null };
export type ManagedPost = TrackedClubPost & { status: "draft" | "published" };
type Draft = { id?: string; clubId: string; title: string; body: string; imageUrl: string; linkUrl: string; eventAt: string; expiresAt: string; isFeatured: boolean };
const empty = (clubId: string): Draft => ({ clubId, title: "", body: "", imageUrl: "", linkUrl: "", eventAt: "", expiresAt: "", isFeatured: false });
const localDate = (value: string | null | undefined) => value ? new Date(new Date(value).getTime() - new Date(value).getTimezoneOffset() * 60_000).toISOString().slice(0, 16) : "";

export function ClubPostsManager({ clubs, posts, emailConfigured }: { clubs: OfficerClub[]; posts: ManagedPost[]; emailConfigured: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [clubId, setClubId] = useState(clubs[0]?.id ?? "");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [emailOpen, setEmailOpen] = useState(false);
  const [emailSubject, setEmailSubject] = useState("");
  const [emailBody, setEmailBody] = useState("");
  const [sendingEmail, setSendingEmail] = useState(false);
  const [preview, setPreview] = useState(false);
  const club = clubs.find((item) => item.id === (draft?.clubId ?? clubId));
  const currentPosts = useMemo(() => posts.filter((post) => post.clubId === clubId), [posts, clubId]);
  const previewPost = draft && club ? { id: draft.id ?? "preview", clubId: club.id, clubName: club.name, clubSlug: club.slug, clubCategory: club.category, clubLogoUrl: club.logoUrl, title: draft.title || "Your post title", body: draft.body || "Your post text will preview here.", imageUrl: draft.imageUrl || null, linkUrl: draft.linkUrl || null, publishedAt: new Date().toISOString(), eventAt: draft.eventAt ? new Date(draft.eventAt).toISOString() : null, expiresAt: null, isFeatured: draft.isFeatured, status: "published" as const } : null;
  function edit(post?: ManagedPost) {
    if (post) setClubId(post.clubId);
    setPreview(false);
    setDraft(post ? { id: post.id, clubId: post.clubId, title: post.title, body: post.body, imageUrl: post.imageUrl ?? "", linkUrl: post.linkUrl ?? "", eventAt: localDate(post.eventAt), expiresAt: localDate(post.expiresAt), isFeatured: Boolean(post.isFeatured) } : empty(clubId));
  }
  async function persist(value: Draft, status: "draft" | "published") {
    setSaving(true);
    const result = await saveOfficerPost({ ...value, status });
    setSaving(false);
    if (!result.ok) { toast({ message: result.error, tone: "error" }); return; }
    setDraft(null); setPreview(false); router.refresh();
    toast({
      message: status === "published"
        ? result.data.emailFailedCount
          ? `Update published. ${result.data.emailSentCount} applicant emails sent; ${result.data.emailFailedCount} failed.`
          : `Update published. ${result.data.emailSentCount} applicant emails sent.`
        : "Draft saved",
      tone: status === "published" && result.data.emailFailedCount ? "error" : "success",
    });
  }
  async function save(status: "draft" | "published") { if (draft) await persist(draft, status); }
  async function remove(post: ManagedPost) {
    if (!window.confirm(`Delete “${post.title}”? This cannot be undone.`)) return;
    const result = await deleteOfficerPost(post.id, post.clubId);
    if (!result.ok) { toast({ message: result.error, tone: "error" }); return; }
    router.refresh(); toast({ message: "Post deleted", tone: "success" });
  }
  async function sendEmail(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!club || sendingEmail || !window.confirm(`Send this recruitment update privately to students who track or applied to ${club.name}?`)) return;
    setSendingEmail(true);
    const result = await sendClubRecruitmentEmail({ clubId: club.id, subject: emailSubject, body: emailBody });
    setSendingEmail(false);
    if (!result.ok) { toast({ message: result.error, tone: "error" }); return; }
    setEmailOpen(false);
    setEmailSubject("");
    setEmailBody("");
    toast({ message: result.data.failed ? `Email sent to ${result.data.sent}; ${result.data.failed} could not be delivered.` : `Email sent to ${result.data.sent} students.`, tone: result.data.failed ? "error" : "success" });
  }
  const field = "min-h-11 w-full rounded-sm border border-rule-strong bg-surface px-3 text-[14px] text-ink placeholder:text-ink-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700";
  if (!clubs.length) return <PageContainer><PageHeader title="Updates" /><p className="rounded-md border border-rule bg-surface p-5 text-ink-3">No club has been assigned to this account yet. Ask a Quad admin to invite you.</p></PageContainer>;
  return <PageContainer className="max-w-[1100px]"><PageHeader title="Updates" meta="Create updates for students tracking or applying to your club." actions={<div className="flex flex-wrap gap-2"><Button variant="secondary" disabled={!club} icon={<Mail size={15} aria-hidden="true" />} onClick={() => setEmailOpen((open) => !open)}>Email students</Button><Button variant="primary" icon={<Plus size={16} aria-hidden="true" />} onClick={() => edit()}>New update</Button></div>} />
    {clubs.length > 1 && <div className="mb-5"><label htmlFor="officer-post-club" className="mb-1.5 block text-[13px] font-medium text-ink-2">Club</label><select id="officer-post-club" className={`${field} max-w-md`} value={clubId} onChange={(event) => { setClubId(event.target.value); setDraft(null); setEmailOpen(false); }}><option value="" disabled>Select club</option>{clubs.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></div>}
    {emailOpen && <form onSubmit={sendEmail} className="mb-8 rounded-md border border-rule bg-surface p-5 md:p-6"><div className="flex items-start gap-3"><Mail size={19} className="mt-0.5 text-ink-3" aria-hidden="true" /><div><h2 className="h2">Email students tracking {club?.name}</h2><p className="mt-1 max-w-2xl text-[13px] leading-5 text-ink-3">Delivered privately to students who track or have submitted an application to this club. Each student receives an individual email.</p></div></div>{!emailConfigured && <p role="status" className="mt-4 rounded-sm bg-surface-sunken p-3 text-[13px] text-ink-3">Email delivery is not configured on this server.</p>}<label className="mt-4 grid gap-1.5 text-[13px] font-medium text-ink-2">Subject<input className={field} maxLength={160} value={emailSubject} onChange={(event) => setEmailSubject(event.target.value)} required /></label><label className="mt-3 grid gap-1.5 text-[13px] font-medium text-ink-2">Message<textarea className={`${field} min-h-36 py-2.5`} maxLength={5000} value={emailBody} onChange={(event) => setEmailBody(event.target.value)} required /></label><div className="mt-4 flex flex-wrap gap-2"><Button type="submit" variant="primary" loading={sendingEmail} disabled={!emailConfigured || sendingEmail || !emailSubject.trim() || !emailBody.trim()}>Review and send email</Button><Button type="button" variant="ghost" disabled={sendingEmail} onClick={() => setEmailOpen(false)}>Cancel</Button></div></form>}
    {draft && <section className="mb-8 rounded-md border border-rule bg-surface p-5 md:p-6"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="h2">{draft.id ? "Edit update" : "New update"}</h2><Button variant="secondary" icon={<Eye size={15} aria-hidden="true" />} onClick={() => setPreview((value) => !value)}>{preview ? "Edit details" : "Preview"}</Button></div>
      {preview ? previewPost && <div className="mx-auto mt-5 max-w-2xl"><PostCard post={previewPost as TrackedClubPost} /></div> : <div className="mt-5 grid gap-4 md:grid-cols-2"><label className="grid gap-1.5 text-[13px] font-medium text-ink-2">Title <span className="font-normal text-ink-3">{draft.title.length}/80</span><input className={field} maxLength={80} value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} /></label><label className="grid gap-1.5 text-[13px] font-medium text-ink-2">Optional image URL<input type="url" className={field} placeholder="https://…" value={draft.imageUrl} onChange={(e) => setDraft({ ...draft, imageUrl: e.target.value })} /></label><label className="grid gap-1.5 text-[13px] font-medium text-ink-2 md:col-span-2">Update <span className="font-normal text-ink-3">{draft.body.length}/500</span><textarea className={`${field} min-h-32 py-2.5`} maxLength={500} value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} /></label><label className="grid gap-1.5 text-[13px] font-medium text-ink-2">Optional link<input type="url" className={field} placeholder="https://…" value={draft.linkUrl} onChange={(e) => setDraft({ ...draft, linkUrl: e.target.value })} /></label><label className="grid gap-1.5 text-[13px] font-medium text-ink-2">Event date and time<input type="datetime-local" className={field} value={draft.eventAt} onChange={(e) => setDraft({ ...draft, eventAt: e.target.value })} /></label><label className="grid gap-1.5 text-[13px] font-medium text-ink-2">Optional expiry<input type="datetime-local" className={field} value={draft.expiresAt} onChange={(e) => setDraft({ ...draft, expiresAt: e.target.value })} /></label><label className="flex min-h-11 items-center gap-2 text-[14px] text-ink-2"><input type="checkbox" checked={draft.isFeatured} onChange={(e) => setDraft({ ...draft, isFeatured: e.target.checked })} />Feature this update <span className="text-ink-3">(replaces your current featured update)</span></label></div>}
      <div className="mt-5 flex flex-wrap gap-2"><Button variant="secondary" disabled={saving} onClick={() => save("draft")}>Save as draft</Button><Button variant="primary" disabled={saving || !draft.title.trim() || !draft.body.trim()} loading={saving} onClick={() => save("published")}>Publish update</Button><Button variant="ghost" onClick={() => { setDraft(null); setPreview(false); }}>Cancel</Button></div>
    </section>}
    <div className="grid gap-3">{currentPosts.length ? currentPosts.map((post) => <article key={post.id} className="flex flex-wrap items-center justify-between gap-4 rounded-md border border-rule bg-surface p-4"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h2 className="truncate text-[16px] font-semibold text-ink">{post.title}</h2><span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${post.status === "published" ? "bg-green-50 text-green-800" : "bg-surface-sunken text-ink-3"}`}>{post.status === "published" ? "Published" : "Draft"}</span>{post.isFeatured && <span className="rounded-full bg-[#F8EBC2] px-2.5 py-1 text-[11px] font-semibold text-[#6E5200]">Featured</span>}</div><p className="mt-1 line-clamp-2 text-[13px] text-ink-3">{post.body}</p>{post.expiresAt && <p className="meta mt-1 text-ink-3">Expires {new Date(post.expiresAt).toLocaleDateString()}</p>}</div><div className="flex flex-wrap gap-2"><Button size="sm" variant="secondary" icon={<Pencil size={14} aria-hidden="true" />} onClick={() => edit(post)}>Edit</Button>{post.status === "published" ? <Button size="sm" variant="secondary" onClick={() => void persist({ id: post.id, clubId: post.clubId, title: post.title, body: post.body, imageUrl: post.imageUrl ?? "", linkUrl: post.linkUrl ?? "", eventAt: localDate(post.eventAt), expiresAt: localDate(post.expiresAt), isFeatured: false }, "draft")}>Unpublish</Button> : <Button size="sm" variant="primary" onClick={() => void persist({ id: post.id, clubId: post.clubId, title: post.title, body: post.body, imageUrl: post.imageUrl ?? "", linkUrl: post.linkUrl ?? "", eventAt: localDate(post.eventAt), expiresAt: localDate(post.expiresAt), isFeatured: Boolean(post.isFeatured) }, "published")}>Publish</Button>}<Button size="sm" variant="danger-ghost" icon={<Trash2 size={14} aria-hidden="true" />} onClick={() => remove(post)}>Delete</Button></div></article>) : <p className="rounded-md border border-rule bg-surface p-5 text-[14px] text-ink-3">No updates yet. Create an update to share with students.</p>}</div>
  </PageContainer>;
}

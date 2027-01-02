"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { fail, ok, requireUser } from "@/lib/actions";
import { env, isEmailConfigured } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendNotificationEmail } from "@/lib/notification-email";
import type { ActionResult, ClubPost } from "@/lib/types";

const postInput = z.object({
  id: z.string().uuid().optional(),
  clubId: z.string().min(1).max(120),
  title: z.string().trim().min(1).max(80),
  body: z.string().trim().min(1).max(500),
  imageUrl: z.string().trim().url().or(z.literal("")).optional(),
  linkUrl: z.string().trim().url().or(z.literal("")).optional(),
  eventAt: z.string().optional(),
  expiresAt: z.string().optional(),
  isFeatured: z.boolean().default(false),
  status: z.enum(["draft", "published"]),
});

function safeUrl(value?: string) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch { return null; }
}

export async function saveOfficerPost(input: z.input<typeof postInput>): Promise<ActionResult<{ post: ClubPost; emailSentCount: number; emailFailedCount: number }>> {
  const parsed = postInput.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the post details.");
  const session = await requireUser();
  if ("error" in session) return fail(session.error);
  const value = parsed.data;
  const { data: assignment } = await session.supabase.from("club_admins").select("club_id").eq("club_id", value.clubId).eq("user_id", session.user.id).maybeSingle();
  if (!assignment) return fail("You can only manage posts for a club assigned to your account.");
  const imageUrl = value.imageUrl ? safeUrl(value.imageUrl) : null;
  const linkUrl = value.linkUrl ? safeUrl(value.linkUrl) : null;
  if (value.imageUrl && !imageUrl) return fail("Enter a valid http or https image URL.");
  if (value.linkUrl && !linkUrl) return fail("Enter a valid http or https link.");
  const parseDate = (date: string | undefined) => date ? new Date(date).toISOString() : null;
  let eventAt: string | null;
  let expiresAt: string | null;
  try { eventAt = parseDate(value.eventAt); expiresAt = parseDate(value.expiresAt); }
  catch { return fail("Enter valid event and expiry dates."); }
  if (expiresAt && Date.parse(expiresAt) <= Date.now() && value.status === "published") return fail("A published post must have an expiry date in the future.");
  const now = new Date().toISOString();
  if (value.isFeatured && value.status === "published") {
    const { error: clearError } = await session.supabase.from("club_posts").update({ is_featured: false }).eq("club_id", value.clubId).eq("is_featured", true);
    if (clearError) return fail(clearError.message);
  }
  const row = {
    club_id: value.clubId, title: value.title, body: value.body, image_url: imageUrl, link_url: linkUrl,
    event_at: eventAt, expires_at: expiresAt, is_featured: value.isFeatured && value.status === "published",
    status: value.status, is_published: value.status === "published", updated_at: now,
    ...(value.status === "published" ? { published_at: now } : { is_featured: false }),
  };
  const result = value.id
    ? await session.supabase.from("club_posts").update(row).eq("id", value.id).eq("club_id", value.clubId).select("id, club_id, title, body, image_url, link_url, published_at, event_at, expires_at, is_featured, status").single()
    : await session.supabase.from("club_posts").insert(row).select("id, club_id, title, body, image_url, link_url, published_at, event_at, expires_at, is_featured, status").single();
  if (result.error) return fail(result.error.code === "23505" ? "This club already has a featured post. Try again." : result.error.message);
  const r = result.data;
  let emailSentCount = 0;
  let emailFailedCount = 0;
  if (value.status === "published") {
    const admin = createAdminClient();
    if (!admin) emailFailedCount = 1;
    else {
      const [{ data: club }, { data: applications, error: applicationsError }] = await Promise.all([
        session.supabase.from("clubs").select("name").eq("id", value.clubId).maybeSingle(),
        admin.from("club_applications").select("user_id").eq("club_id", value.clubId).eq("status", "submitted"),
      ]);
      const userIds = [...new Set((applications ?? []).map((application) => String(application.user_id)))];
      if (applicationsError) emailFailedCount = 1;
      else if (userIds.length) {
        const { data: profiles, error: profilesError } = await admin.from("profiles").select("email").in("id", userIds);
        const emails = [...new Set((profiles ?? []).map((profile) => String(profile.email ?? "").trim().toLowerCase()).filter((email) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)))];
        if (profilesError) emailFailedCount = userIds.length;
        else {
          const clubName = String(club?.name ?? "Your club");
          const text = `${r.body}\n\nYou’re receiving this because you applied to ${clubName} on Quad.\nView updates: ${env.siteUrl}/posts`;
          for (let offset = 0; offset < emails.length; offset += 5) {
            const batch = emails.slice(offset, offset + 5);
            const sent = await Promise.all(batch.map((email) => sendNotificationEmail(email, `${clubName}: ${r.title}`, text)));
            emailSentCount += sent.filter(Boolean).length;
            emailFailedCount += sent.filter((ok) => !ok).length;
          }
          emailFailedCount += userIds.length - emails.length;
        }
      }
    }
  }
  revalidatePath("/club/posts"); revalidatePath("/posts"); revalidatePath("/applications"); revalidatePath("/clubs/[slug]", "page");
  return ok({ post: { id: r.id, clubId: r.club_id, title: r.title, body: r.body, imageUrl: r.image_url, linkUrl: r.link_url, publishedAt: r.published_at, eventAt: r.event_at, expiresAt: r.expires_at, isFeatured: r.is_featured, status: r.status }, emailSentCount, emailFailedCount });
}

export async function deleteOfficerPost(id: string, clubId: string): Promise<ActionResult> {
  if (!z.string().uuid().safeParse(id).success) return fail("Invalid post.");
  const session = await requireUser();
  if ("error" in session) return fail(session.error);
  const { data: assignment } = await session.supabase.from("club_admins").select("club_id").eq("club_id", clubId).eq("user_id", session.user.id).maybeSingle();
  if (!assignment) return fail("You can only manage posts for a club assigned to your account.");
  const { error } = await session.supabase.from("club_posts").delete().eq("id", id).eq("club_id", clubId);
  if (error) return fail(error.message);
  revalidatePath("/club/posts"); revalidatePath("/posts"); revalidatePath("/applications"); revalidatePath("/clubs/[slug]", "page");
  return ok(null);
}

const recruitmentEmailInput = z.object({
  clubId: z.string().min(1).max(120),
  subject: z.string().trim().min(3).max(160),
  body: z.string().trim().min(1).max(5000),
});

/** Send one private recruitment update to students who track or applied to the assigned club. */
export async function sendClubRecruitmentEmail(input: z.input<typeof recruitmentEmailInput>): Promise<ActionResult<{ sent: number; failed: number }>> {
  const parsed = recruitmentEmailInput.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the email details.");
  const session = await requireUser();
  if ("error" in session) return fail(session.error);
  const { clubId, subject, body } = parsed.data;
  const { data: assignment } = await session.supabase.from("club_admins").select("club_id").eq("club_id", clubId).eq("user_id", session.user.id).maybeSingle();
  if (!assignment) return fail("You can only email students for a club assigned to your account.");
  if (!isEmailConfigured()) return fail("Recruitment email is not configured on this server yet.");
  const admin = createAdminClient();
  if (!admin) return fail("Recruitment email is not configured on this server yet.");
  const [{ data: club }, { data: tracked, error: trackedError }, { data: applications, error: applicationsError }] = await Promise.all([
    session.supabase.from("clubs").select("name").eq("id", clubId).maybeSingle(),
    admin.from("tracker_entries").select("user_id").eq("club_id", clubId),
    admin.from("club_applications").select("user_id").eq("club_id", clubId).eq("status", "submitted"),
  ]);
  if (!club) return fail("Club not found.");
  if (trackedError || applicationsError) return fail("Student recipients could not be loaded. Try again later.");
  const userIds = [...new Set([...(tracked ?? []), ...(applications ?? [])].map((row) => String(row.user_id)))];
  if (!userIds.length) return fail("No students are currently tracking or applying to this club.");
  if (userIds.length > 500) return fail("This audience is larger than the current sending limit. Contact Quad support to arrange delivery.");
  const { data: profiles, error: profilesError } = await admin.from("profiles").select("email").in("id", userIds);
  if (profilesError) return fail("Student email addresses could not be loaded. Try again later.");
  const emails = [...new Set((profiles ?? []).map((profile) => String(profile.email ?? "").trim().toLowerCase()).filter((email) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)))];
  if (!emails.length) return fail("No valid student email addresses were found.");
  const clubName = String(club.name);
  const text = `${body}\n\nYou’re receiving this because you track or applied to ${clubName} on Quad.\nSee updates: ${env.siteUrl}/posts`;
  let sent = 0;
  let failed = 0;
  for (let offset = 0; offset < emails.length; offset += 5) {
    const batch = emails.slice(offset, offset + 5);
    const results = await Promise.all(batch.map(async (to) => {
      try {
        const response = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
          body: JSON.stringify({ from: process.env.REMINDER_FROM_EMAIL, to: [to], subject: `${clubName}: ${subject}`, text }),
        });
        return response.ok;
      } catch {
        return false;
      }
    }));
    sent += results.filter(Boolean).length;
    failed += results.filter((ok) => !ok).length;
  }
  revalidatePath("/club/posts");
  return ok({ sent, failed });
}

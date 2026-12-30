"use server";
import { refresh, updateTag } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { fail, ok, requireUser } from "@/lib/actions";
import { isGoogleConfigured } from "@/lib/env";
import { markClubDirtyForAllUsers } from "@/lib/google/sync";
import {
  adminCycleSchema,
  adminEventSchema,
  adminIdentitySchema,
  adminLinksSchema,
  adminMembershipSchema,
  adminPostSchema,
  adminProfileSchema,
  firstError,
  uuid,
} from "@/lib/validation";
import type { ActionResult } from "@/lib/types";

async function requireAdmin() {
  const s = await requireUser();
  if ("error" in s) return s;
  const { data } = await s.supabase.from("profiles").select("role").eq("id", s.user.id).maybeSingle();
  if (data?.role !== "admin") return { error: "Admins only." };
  return s;
}

function afterClubChange(clubId: string, slug?: string) {
  updateTag("clubs");
  updateTag(`club:${clubId}`);
  if (slug) updateTag(`club-slug:${slug}`);
  if (isGoogleConfigured()) after(() => markClubDirtyForAllUsers(clubId));
  refresh();
}

async function touch(s: Exclude<Awaited<ReturnType<typeof requireAdmin>>, { error: string }>, clubId: string) {
  await s.supabase.from("clubs").update({ updated_at: new Date().toISOString() }).eq("id", clubId);
}

export async function saveIdentity(input: z.input<typeof adminIdentitySchema>): Promise<ActionResult<{ id: string }>> {
  const p = adminIdentitySchema.safeParse(input);
  if (!p.success) return fail(firstError(p.error));
  const s = await requireAdmin();
  if ("error" in s) return fail(s.error);
  const v = p.data;
  const row = {
    name: v.name, slug: v.slug, category: v.category, tags: v.tags, member_type: v.memberType, sole_id: v.soleId,
    contact_email: v.contactEmail, advisor: v.advisor || null, sole_verified: v.soleVerified,
  };
  if (!v.id) {
    const { data, error } = await s.supabase.from("clubs").insert(row).select("id").single();
    if (error) return fail(error.code === "23505" ? "That slug is taken." : error.message);
    afterClubChange(data.id);
    return ok({ id: data.id });
  }
  const { data: old } = await s.supabase.from("clubs").select("slug").eq("id", v.id).maybeSingle();
  const { error } = await s.supabase.from("clubs").update(row).eq("id", v.id);
  if (error) return fail(error.code === "23505" ? "That slug is taken." : error.message);
  if (old && old.slug !== v.slug) {
    await s.supabase.from("club_slug_redirects").upsert({ old_slug: old.slug, club_id: v.id }, { onConflict: "old_slug" });
    updateTag(`club-slug:${old.slug}`);
  }
  afterClubChange(v.id, v.slug);
  return ok({ id: v.id });
}

export async function saveProfileFields(input: z.input<typeof adminProfileSchema>): Promise<ActionResult> {
  const p = adminProfileSchema.safeParse(input);
  if (!p.success) return fail(firstError(p.error));
  const s = await requireAdmin();
  if ("error" in s) return fail(s.error);
  const { error } = await s.supabase
    .from("clubs")
    .update({ short_description: p.data.shortDescription || null, about: p.data.about || null, activities: p.data.activities, member_roles: p.data.memberRoles, focus_areas: p.data.focusAreas, past_projects: p.data.pastProjects })
    .eq("id", p.data.id);
  if (error) return fail(error.message);
  afterClubChange(p.data.id);
  return ok(null);
}

export async function saveClubPost(input: z.input<typeof adminPostSchema>): Promise<ActionResult<{ id: string }>> {
  const p = adminPostSchema.safeParse(input);
  if (!p.success) return fail(firstError(p.error));
  const s = await requireAdmin();
  if ("error" in s) return fail(s.error);
  const v = p.data;
  const row = { club_id: v.clubId, title: v.title, body: v.body, image_url: v.imageUrl, link_url: v.linkUrl, status: v.isPublished ? "published" : "draft", is_published: v.isPublished, updated_at: new Date().toISOString(), ...(v.isPublished ? { published_at: new Date().toISOString() } : {}) };
  const result = v.id
    ? await s.supabase.from("club_posts").update(row).eq("id", v.id).select("id").single()
    : await s.supabase.from("club_posts").insert(row).select("id").single();
  if (result.error) return fail(result.error.message);
  await touch(s, v.clubId);
  afterClubChange(v.clubId);
  return ok({ id: result.data.id });
}

export async function deleteClubPost(id: string, clubId: string): Promise<ActionResult> {
  if (!uuid.safeParse(id).success || !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,119}$/.test(clubId)) return fail("Invalid post.");
  const s = await requireAdmin();
  if ("error" in s) return fail(s.error);
  const { error } = await s.supabase.from("club_posts").delete().eq("id", id).eq("club_id", clubId);
  if (error) return fail(error.message);
  await touch(s, clubId);
  afterClubChange(clubId);
  return ok(null);
}

export async function saveMembership(input: z.input<typeof adminMembershipSchema>): Promise<ActionResult> {
  const p = adminMembershipSchema.safeParse(input);
  if (!p.success) return fail(firstError(p.error));
  const s = await requireAdmin();
  if ("error" in s) return fail(s.error);
  const v = p.data;
  const { error } = await s.supabase
    .from("clubs")
    .update({
      commitment_min_hours: v.commitmentMin, commitment_max_hours: v.commitmentMax, meeting_days: v.meetingDays,
      meeting_time: v.meetingTime, meeting_format: v.meetingFormat, meeting_location: v.meetingLocation || null, majors: v.majors,
    })
    .eq("id", v.id);
  if (error) return fail(error.message);
  afterClubChange(v.id);
  return ok(null);
}

export async function saveLinks(input: z.input<typeof adminLinksSchema>): Promise<ActionResult> {
  const p = adminLinksSchema.safeParse(input);
  if (!p.success) return fail(firstError(p.error));
  const s = await requireAdmin();
  if ("error" in s) return fail(s.error);
  const v = p.data;
  const { error } = await s.supabase
    .from("clubs")
    .update({ website_url: v.websiteUrl, instagram_url: v.instagramUrl, linkedin_url: v.linkedinUrl, apply_url: v.applyUrl })
    .eq("id", v.id);
  if (error) return fail(error.message);
  afterClubChange(v.id);
  return ok(null);
}

export async function saveCycle(input: z.input<typeof adminCycleSchema>): Promise<ActionResult<{ id: string }>> {
  const p = adminCycleSchema.safeParse(input);
  if (!p.success) return fail(firstError(p.error));
  const s = await requireAdmin();
  if ("error" in s) return fail(s.error);
  const v = p.data;
  const row = {
    club_id: v.clubId, term: v.term, year: v.year, opens_at: v.opensAt, deadline_at: v.deadlineAt, decisions_at: v.decisionsAt,
    apply_url: v.applyUrl, has_info_session: v.hasInfoSession, has_coffee_chats: v.hasCoffeeChats, has_interviews: v.hasInterviews, requirements: v.requirements,
  };
  const res = v.id
    ? await s.supabase.from("recruitment_cycles").update(row).eq("id", v.id).select("id").single()
    : await s.supabase.from("recruitment_cycles").insert(row).select("id").single();
  if (res.error) return fail(res.error.code === "23505" ? "A cycle for that term already exists." : res.error.message);
  const cycleId = res.data.id as string;
  await s.supabase.from("essay_prompts").delete().eq("cycle_id", cycleId);
  if (v.prompts.length) {
    await s.supabase.from("essay_prompts").insert(v.prompts.map((pr, i) => ({ cycle_id: cycleId, position: i + 1, prompt: pr.prompt, word_limit: pr.wordLimit })));
  }
  // Keep "1 day before deadline" reminders in step with the deadline (Part 10.6).
  if (v.deadlineAt) {
    // RLS keeps reminders private to each user, so this update runs with the service role.
    const { createAdminClient } = await import("@/lib/supabase/admin");
    const db = createAdminClient();
    if (db) {
      const { data: entries } = await db.from("tracker_entries").select("id").eq("club_id", v.clubId);
      const ids = (entries ?? []).map((e) => e.id);
      if (ids.length) {
        const { data: rems } = await db.from("reminders").select("id, offset_minutes").in("entry_id", ids).eq("relative_to", "deadline");
        for (const r of rems ?? []) {
          await db
            .from("reminders")
            .update({ remind_at: new Date(new Date(v.deadlineAt).getTime() + (r.offset_minutes ?? -1440) * 60_000).toISOString() })
            .eq("id", r.id);
        }
      }
    }
  }
  await touch(s, v.clubId);
  afterClubChange(v.clubId);
  return ok({ id: cycleId });
}

export async function deleteCycle(id: string, clubId: string): Promise<ActionResult> {
  if (!uuid.safeParse(id).success) return fail("Invalid cycle.");
  const s = await requireAdmin();
  if ("error" in s) return fail(s.error);
  const { error } = await s.supabase.from("recruitment_cycles").delete().eq("id", id);
  if (error) return fail(error.message);
  await touch(s, clubId);
  afterClubChange(clubId);
  return ok(null);
}

export async function saveEvent(input: z.input<typeof adminEventSchema>): Promise<ActionResult<{ id: string }>> {
  const p = adminEventSchema.safeParse(input);
  if (!p.success) return fail(firstError(p.error));
  const s = await requireAdmin();
  if ("error" in s) return fail(s.error);
  const v = p.data;
  const row = {
    club_id: v.clubId, cycle_id: v.cycleId, type: v.type, title: v.title, starts_at: v.startsAt, ends_at: v.endsAt, all_day: v.allDay,
    location: v.location || null, url: v.url, description: v.description || null, is_public: v.isPublic,
  };
  const res = v.id
    ? await s.supabase.from("club_events").update(row).eq("id", v.id).select("id").single()
    : await s.supabase.from("club_events").insert(row).select("id").single();
  if (res.error) return fail(res.error.message);
  await touch(s, v.clubId);
  afterClubChange(v.clubId);
  return ok({ id: res.data.id });
}

export async function deleteEvent(id: string, clubId: string): Promise<ActionResult> {
  if (!uuid.safeParse(id).success) return fail("Invalid event.");
  const s = await requireAdmin();
  if ("error" in s) return fail(s.error);
  const { error } = await s.supabase.from("club_events").delete().eq("id", id);
  if (error) return fail(error.message);
  await touch(s, clubId);
  afterClubChange(clubId);
  return ok(null);
}

/** Upload a logo (PNG/SVG/JPG ≤ 512 KB) to the club-logos bucket. */
export async function uploadLogo(form: FormData): Promise<ActionResult<{ url: string }>> {
  const clubId = String(form.get("clubId") ?? "");
  const file = form.get("file");
  if (!uuid.safeParse(clubId).success || !(file instanceof File)) return fail("Choose a file.");
  if (!["image/png", "image/svg+xml", "image/jpeg"].includes(file.type)) return fail("Use a PNG, SVG or JPG.");
  if (file.size > 512 * 1024) return fail("Keep it under 512 KB.");
  const s = await requireAdmin();
  if ("error" in s) return fail(s.error);
  const ext = file.type === "image/svg+xml" ? "svg" : file.type === "image/png" ? "png" : "jpg";
  const path = `${clubId}/${Date.now()}.${ext}`;
  const { error } = await s.supabase.storage.from("club-logos").upload(path, file, { contentType: file.type, upsert: true });
  if (error) return fail(error.message);
  const { data } = s.supabase.storage.from("club-logos").getPublicUrl(path);
  await s.supabase.from("clubs").update({ logo_url: data.publicUrl }).eq("id", clubId);
  afterClubChange(clubId);
  return ok({ url: data.publicUrl });
}

export async function setSuggestionStatus(id: string, status: "open" | "done" | "dismissed"): Promise<ActionResult> {
  if (!uuid.safeParse(id).success) return fail("Invalid suggestion.");
  const s = await requireAdmin();
  if ("error" in s) return fail(s.error);
  const { error } = await s.supabase.from("club_suggestions").update({ status }).eq("id", id);
  if (error) return fail(error.message);
  refresh();
  return ok(null);
}

"use server";

import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { getClubPortalSession } from "@/lib/data/club-portal";
import { createAdminClient } from "@/lib/supabase/admin";
import { fail, ok } from "@/lib/actions";
import type { ActionResult } from "@/lib/types";

const profileSchema = z.object({
  clubId: z.string().trim().min(1).max(120).regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/),
  shortDescription: z.string().trim().max(160),
  about: z.string().trim().max(8000),
  websiteUrl: z.string().trim().max(500).refine((value) => !value || /^https:\/\//i.test(value), "Use an https:// link."),
  instagramUrl: z.string().trim().max(500).refine((value) => !value || /^https:\/\//i.test(value), "Use an https:// link."),
  linkedinUrl: z.string().trim().max(500).refine((value) => !value || /^https:\/\//i.test(value), "Use an https:// link."),
});

export async function saveClubPublicProfile(input: unknown): Promise<ActionResult> {
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the club profile fields.");

  const portal = await getClubPortalSession();
  if (!portal) return fail("Sign in to the club workspace.");
  if (portal.assignmentError || !portal.clubIds.includes(parsed.data.clubId)) return fail("You don't have access to this club.");

  const admin = createAdminClient();
  if (!admin) return fail("Club profile editing isn't configured on this server.");
  const value = parsed.data;
  const { data, error } = await admin.from("clubs").update({
    short_description: value.shortDescription || null,
    about: value.about || null,
    website_url: value.websiteUrl || null,
    instagram_url: value.instagramUrl || null,
    linkedin_url: value.linkedinUrl || null,
    updated_at: new Date().toISOString(),
  }).eq("id", value.clubId).select("id, slug").maybeSingle();
  if (error) return fail(error.message);
  if (!data) return fail("That club profile could not be found.");

  updateTag("clubs");
  updateTag(`club:${data.id}`);
  updateTag(`club-slug:${data.slug}`);
  refresh();
  return ok(null);
}

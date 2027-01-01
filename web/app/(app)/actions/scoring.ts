"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { fail, ok, requireUser } from "@/lib/actions";
import type { ActionResult } from "@/lib/types";

const matchupSchema = z.object({
  clubId: z.string().trim().min(1).max(120),
  leftApplicationId: z.string().uuid(),
  rightApplicationId: z.string().uuid(),
  outcome: z.enum(["left", "right", "tie"]),
}).refine((value) => value.leftApplicationId !== value.rightApplicationId, "Choose two different applicants.");

export async function recordEloMatchup(input: z.input<typeof matchupSchema>): Promise<ActionResult<{ leftRating: number; rightRating: number; kFactor: number }>> {
  const parsed = matchupSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the matchup.");
  const session = await requireUser();
  if ("error" in session) return fail(session.error);
  const value = parsed.data;
  const { data: assignment } = await session.supabase.from("club_admins").select("club_id").eq("club_id", value.clubId).eq("user_id", session.user.id).maybeSingle();
  if (!assignment) return fail("You are not assigned to score this club.");
  const { data, error } = await session.supabase.rpc("record_club_application_elo_matchup", {
    p_club_id: value.clubId,
    p_left_application_id: value.leftApplicationId,
    p_right_application_id: value.rightApplicationId,
    p_outcome: value.outcome,
  });
  if (error) return fail("Couldn't save that comparison. Try again, or ask your club administrator to check the scoring setup.");
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) return fail("The comparison could not be saved.");
  revalidatePath("/club/scoring");
  revalidatePath("/club");
  return ok({ leftRating: Number(row.left_rating), rightRating: Number(row.right_rating), kFactor: Number(row.k_factor) });
}

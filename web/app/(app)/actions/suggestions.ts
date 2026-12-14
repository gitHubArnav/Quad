"use server";
import { z } from "zod";
import { fail, ok, requireUser } from "@/lib/actions";
import { feedbackSchema, firstError } from "@/lib/validation";
import type { ActionResult } from "@/lib/types";

export async function submitFeedback(input: z.input<typeof feedbackSchema>): Promise<ActionResult> {
  const parsed = feedbackSchema.safeParse(input);
  if (!parsed.success) return fail(firstError(parsed.error));
  const s = await requireUser();
  if ("error" in s) return fail(s.error);
  const { data: count } = await s.supabase.rpc("count_today", { p_table: "feedback" });
  if ((count ?? 0) >= 20) return fail("You've sent a lot today. Try again tomorrow.");
  const { error } = await s.supabase.from("feedback").insert({ user_id: s.user.id, ...parsed.data });
  if (error) return fail(error.message);
  return ok(null);
}

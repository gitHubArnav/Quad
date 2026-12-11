import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/supabase/server";
import { isGoogleConfigured } from "@/lib/env";
import { markCalendarDirty, syncUser } from "@/lib/google/sync";

/** Manual "Sync now" for the session user (10s budget). */
export async function POST() {
  if (!isGoogleConfigured()) return NextResponse.json({ error: "not_configured" }, { status: 503 });
  const { user } = await getSessionUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  await markCalendarDirty(user.id);
  const result = await syncUser(user.id, { budgetMs: 10_000 });
  return NextResponse.json(result);
}

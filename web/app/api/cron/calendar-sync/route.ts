import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isGoogleConfigured } from "@/lib/env";
import { syncUser } from "@/lib/google/sync";

/** Cron: process dirty sync items for all users (50s budget). Requires Bearer CRON_SECRET. */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!isGoogleConfigured()) return NextResponse.json({ skipped: "not configured" });
  const db = createAdminClient()!;
  const started = Date.now();
  const { data } = await db.from("calendar_sync_items").select("user_id").eq("dirty", true).lte("next_attempt_at", new Date().toISOString()).limit(2000);
  const users = [...new Set((data ?? []).map((r) => r.user_id as string))];
  let synced = 0;
  let failed = 0;
  let processed = 0;
  for (const userId of users) {
    const left = 50_000 - (Date.now() - started);
    if (left < 2_000) break;
    const r = await syncUser(userId, { budgetMs: Math.min(left - 1_000, 15_000) });
    synced += r.synced;
    failed += r.failed;
    processed++;
  }
  return NextResponse.json({ users: processed, pendingUsers: users.length - processed, synced, failed });
}

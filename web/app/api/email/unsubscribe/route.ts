import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { unsubscribeToken } from "@/lib/email";

/** Signed unsubscribe link from reminder emails: turns email_reminders off. */
export async function GET(request: NextRequest) {
  const u = request.nextUrl.searchParams.get("u") ?? "";
  const t = request.nextUrl.searchParams.get("t") ?? "";
  const expected = unsubscribeToken(u);
  const ok = t.length === expected.length && timingSafeEqual(Buffer.from(t), Buffer.from(expected));
  const db = createAdminClient();
  if (!ok || !db) return new NextResponse("This link is not valid.", { status: 400 });
  await db.from("profiles").update({ email_reminders: false, daily_digest: false }).eq("id", u);
  return new NextResponse("Email reminders are off. You can turn them back on in Quad settings.", { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}

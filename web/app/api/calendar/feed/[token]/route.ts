import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { computeUserCalendar } from "@/lib/data/calendar";
import { buildIcs } from "@/lib/ics";
import { env } from "@/lib/env";

/** Private ICS subscription feed: /api/calendar/feed/<token>.ics (token rotatable in Settings). */
export async function GET(_req: NextRequest, ctx: RouteContext<"/api/calendar/feed/[token]">) {
  const { token: raw } = await ctx.params;
  const token = raw.replace(/\.ics$/, "");
  if (!/^[a-f0-9]{48}$/.test(token)) return new NextResponse("Not found", { status: 404 });
  const db = createAdminClient();
  if (!db) return new NextResponse("Not configured", { status: 503 });
  const { data: profile } = await db.from("profiles").select("id").eq("ics_token", token).maybeSingle();
  if (!profile) return new NextResponse("Not found", { status: 404 });
  const now = Date.now();
  const items = await computeUserCalendar(db, profile.id, new Date(now - 30 * 86_400_000), new Date(now + 180 * 86_400_000));
  return new NextResponse(buildIcs(items, { siteUrl: env.siteUrl }), {
    headers: { "Content-Type": "text/calendar; charset=utf-8", "Cache-Control": "private, max-age=900" },
  });
}

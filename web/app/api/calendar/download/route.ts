import { NextResponse } from "next/server";
import { getCalendar } from "@/lib/data/user";
import { getSessionUser } from "@/lib/supabase/server";
import { buildIcs } from "@/lib/ics";
import { env } from "@/lib/env";

/** Authenticated one-off .ics download (replaces the old client-side export). */
export async function GET() {
  const { user } = await getSessionUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const now = Date.now();
  const items = await getCalendar(new Date(now - 30 * 86_400_000), new Date(now + 180 * 86_400_000));
  return new NextResponse(buildIcs(items, { siteUrl: env.siteUrl }), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="quad-club-calendar.ics"',
      "Cache-Control": "private, no-store",
    },
  });
}

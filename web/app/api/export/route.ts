import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

/** Authenticated JSON export of everything Quad stores for the user (Settings → Data). */
export async function GET() {
  const { supabase, user } = await getSessionUser();
  if (!user || !supabase) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const tables = ["user_clubs", "tracker_entries", "reminders", "personal_events", "calendar_inclusions", "calendar_exclusions", "club_views", "club_suggestions", "feedback"] as const;
  const [profile, ...rest] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    ...tables.map((t) => supabase.from(t).select("*")),
  ]);
  const { data: entries } = await supabase.from("tracker_entries").select("id");
  const history = entries?.length ? await supabase.from("tracker_status_history").select("*").in("entry_id", entries.map((e) => e.id)) : { data: [] };
  const admin = createAdminClient();
  const google = admin ? await admin.from("google_connections").select("google_email, scope, status, last_synced_at, created_at").eq("user_id", user.id).maybeSingle() : { data: null };
  const body: Record<string, unknown> = { exported_at: new Date().toISOString(), profile: profile.data, tracker_status_history: history.data, google_connection: google.data };
  tables.forEach((t, i) => (body[t] = rest[i].data));
  return new NextResponse(JSON.stringify(body, null, 2), {
    headers: { "Content-Type": "application/json", "Content-Disposition": 'attachment; filename="quad-export.json"', "Cache-Control": "no-store" },
  });
}

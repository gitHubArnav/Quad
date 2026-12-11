import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { decrypt } from "@/lib/google/crypto";
import { revokeToken } from "@/lib/google/oauth";
import { tokenProvider } from "@/lib/google/sync";

/** Optionally deletes the Quad calendar, revokes the token, removes connection + sync items. */
export async function POST(request: NextRequest) {
  const { user } = await getSessionUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const db = createAdminClient();
  if (!db) return NextResponse.json({ error: "not_configured" }, { status: 503 });
  const body = (await request.json().catch(() => ({}))) as { deleteCalendar?: boolean };
  const { data: conn } = await db.from("google_connections").select("*").eq("user_id", user.id).maybeSingle();
  if (conn) {
    if (body.deleteCalendar && conn.quad_calendar_id) {
      try {
        const token = await tokenProvider(db, conn)();
        await fetch(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(conn.quad_calendar_id)}`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch {
        // Token may already be invalid; continue disconnecting.
      }
    }
    try {
      await revokeToken(decrypt(conn.refresh_token_enc));
    } catch {
      // ignore
    }
  }
  await db.from("calendar_sync_items").delete().eq("user_id", user.id);
  await db.from("google_connections").delete().eq("user_id", user.id);
  return NextResponse.json({ ok: true });
}

import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { encrypt } from "@/lib/google/crypto";
import { OAUTH_COOKIE, emailFromIdToken, exchangeCode, reasonFor } from "@/lib/google/oauth";
import { markCalendarDirty, syncUser } from "@/lib/google/sync";

function back(request: NextRequest, query: string) {
  const res = NextResponse.redirect(new URL(`/settings?${query}#calendar`, request.url));
  res.cookies.delete({ name: OAUTH_COOKIE, path: "/api/google" });
  return res;
}

/**
 * OAuth callback: verifies state and session, exchanges the code (PKCE), encrypts and
 * stores the refresh token, creates the "Quad" calendar and runs an initial sync
 * with a 10s budget (the rest is left to the queue).
 */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const err = url.searchParams.get("error");
  if (err) return back(request, `google=error&reason=${reasonFor(err)}`);
  const raw = request.cookies.get(OAUTH_COOKIE)?.value;
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  let saved: { state: string; verifier: string; uid: string } | null = null;
  try {
    saved = raw ? JSON.parse(raw) : null;
  } catch {
    saved = null;
  }
  const { user } = await getSessionUser();
  if (!user || !saved || !code || saved.state !== state || saved.uid !== user.id) return back(request, "google=error&reason=error");

  const db = createAdminClient();
  if (!db) return back(request, "google=error&reason=not_configured");
  try {
    const tokens = await exchangeCode(code, saved.verifier);
    if (!tokens.refresh_token) return back(request, "google=error&reason=error");
    const email = emailFromIdToken(tokens.id_token) ?? "Google account";
    const { error } = await db.from("google_connections").upsert(
      {
        user_id: user.id,
        google_email: email,
        refresh_token_enc: encrypt(tokens.refresh_token),
        access_token_enc: encrypt(tokens.access_token),
        access_token_expires_at: new Date(Date.now() + tokens.expires_in * 1000).toISOString(),
        scope: tokens.scope,
        status: "active",
        last_error: null,
        quad_calendar_id: null,
      },
      { onConflict: "user_id" },
    );
    if (error) throw new Error(error.message);
    await db.from("calendar_sync_items").delete().eq("user_id", user.id);
    await markCalendarDirty(user.id, db);
    await syncUser(user.id, { budgetMs: 10_000 }); // creates the Quad calendar on first run
    return back(request, "google=connected");
  } catch (e) {
    const codeName = e instanceof Error && "code" in e ? String((e as { code: string }).code) : "error";
    console.error("google callback", e);
    return back(request, `google=error&reason=${reasonFor(codeName)}`);
  }
}

import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/supabase/server";
import { isGoogleConfigured } from "@/lib/env";
import { OAUTH_COOKIE, authUrl, createPkce } from "@/lib/google/oauth";

/** Starts Google OAuth (state + PKCE) for the signed-in user. */
export async function GET(request: NextRequest) {
  if (!isGoogleConfigured()) return NextResponse.redirect(new URL("/settings?google=error&reason=not_configured#calendar", request.url));
  const { user } = await getSessionUser();
  if (!user) return NextResponse.redirect(new URL("/login?next=/settings", request.url));
  const { verifier, challenge, state } = createPkce();
  const res = NextResponse.redirect(authUrl(state, challenge));
  res.cookies.set(OAUTH_COOKIE, JSON.stringify({ state, verifier, uid: user.id }), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 600,
    path: "/api/google",
  });
  return res;
}

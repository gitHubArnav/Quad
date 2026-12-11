import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

/** Magic-link fallback: verifies token_hash + type, then redirects like the code flow. */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const tokenHash = url.searchParams.get("token_hash");
  const code = url.searchParams.get("code");
  const type = (url.searchParams.get("type") ?? "email") as EmailOtpType;
  const nextParam = url.searchParams.get("next");
  const next = nextParam && nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : null;
  const supabase = await createClient();
  if ((!tokenHash && !code) || !supabase) return NextResponse.redirect(new URL("/login", url));
  const { data, error } = tokenHash
    ? await supabase.auth.verifyOtp({ token_hash: tokenHash, type })
    : await supabase.auth.exchangeCodeForSession(code!);
  if (error || !data.user) return NextResponse.redirect(new URL("/login?error=link", url));
  const { data: profile } = await supabase.from("profiles").select("onboarding_completed_at").eq("id", data.user.id).maybeSingle();
  return NextResponse.redirect(new URL(next ?? (profile?.onboarding_completed_at ? "/for-you" : "/onboarding"), url));
}

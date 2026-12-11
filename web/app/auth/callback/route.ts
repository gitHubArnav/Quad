import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

function redirectTo(request: NextRequest, path: string) {
  return NextResponse.redirect(new URL(path, request.url));
}

function isUclaAddress(value: string | undefined) {
  return Boolean(value && /^[^\s@]+@(?:g\.)?ucla\.edu$/i.test(value));
}

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const requestedNext = requestUrl.searchParams.get("next") ?? "/";
  const safeNext = requestedNext.startsWith("/") && !requestedNext.startsWith("//") ? requestedNext : "/";
  const response = redirectTo(request, safeNext);
  const redirectWithCookies = (path: string) => {
    response.headers.set("Location", new URL(path, request.url).toString());
    return response;
  };
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!code || !supabaseUrl || !supabaseKey) return redirectTo(request, "/login?error=oauth");

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookiesToSet) => {
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
  if (exchangeError) return redirectTo(request, "/login?error=oauth");

  const { data: { user } } = await supabase.auth.getUser();
  if (!isUclaAddress(user?.email)) {
    await supabase.auth.signOut();
    return redirectWithCookies("/login?error=domain");
  }

  if (safeNext === "/club-dashboard") {
    const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
    if (profile?.role !== "club_admin") {
      await supabase.auth.signOut();
      return redirectWithCookies("/login?error=club-access");
    }
  }

  return response;
}

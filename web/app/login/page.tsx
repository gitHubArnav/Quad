"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient, hasSupabaseConfig } from "@/lib/supabase/client";
import { QuadLockup } from "@/components/brand/QuadMark";

export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const destination = useRef("/onboarding");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const next = params.get("next");
    const authError = params.get("error");

    if (next?.startsWith("/") && !next.startsWith("//")) destination.current = next;
    if (authError === "domain") setError("Use a UCLA Google account ending in ucla.edu or g.ucla.edu.");
    else if (authError === "club-access") setError("This account hasn’t been assigned club officer access yet.");
    else if (authError === "oauth") setError("Google sign-in didn’t finish. Please try again.");
  }, []);

  async function googleSignIn() {
    setError("");
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return setError("Sign-in isn’t configured on this server yet.");

    setBusy(true);
    const callback = new URL("/auth/callback", window.location.origin);
    callback.searchParams.set("next", destination.current);
    const { error: signInError } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: callback.toString(), queryParams: { prompt: "select_account" } },
    });

    if (signInError) {
      setBusy(false);
      setError(signInError.message);
    }
  }

  return (
    <main className="login-page">
      <header className="public-header">
        <Link href="/" aria-label="Quad home"><QuadLockup size={28} /></Link>
        <Link href="/explore" className="button-secondary">Browse clubs</Link>
      </header>
      <section className="login-panel" aria-labelledby="login-title">
        <div className="login-lockup"><QuadLockup size={28} /></div>
        <p className="eyebrow">UCLA STUDENTS & CLUB OFFICERS</p>
        <h1 id="login-title">Sign in to Quad</h1>
        <p className="login-code-copy">Continue with your UCLA Google account. Quad accepts accounts ending in <strong>ucla.edu</strong> or <strong>g.ucla.edu</strong>.</p>
        <button className="button-primary google-button" type="button" onClick={googleSignIn} disabled={busy || !hasSupabaseConfig()}>
          <span aria-hidden="true">G</span>{busy ? "Opening Google…" : "Continue with Google"}
        </button>
        {!hasSupabaseConfig() && <p className="login-config">Sign-in is not configured on this server yet.</p>}
        <p className="login-config">Club officer access is limited to accounts assigned to a club.</p>
        {error && <p className="login-error" role="alert">{error}</p>}
        <p className="login-legal">Independent student project. Not affiliated with or endorsed by UCLA.</p>
      </section>
      <footer className="public-footer"><span>© 2026 Quad</span><Link href="/privacy">Privacy</Link></footer>
    </main>
  );
}

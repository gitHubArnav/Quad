"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { clubs } from "@/lib/clubs";
import { QuadLockup } from "@/components/brand/QuadMark";
import { LandingPreview } from "@/components/landing/LandingPreview";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export default function LandingPage() {
  const router = useRouter();
  useEffect(() => {
    const destinations: Record<string, string> = { "#explore": "/explore", "#calendar": "/calendar", "#applications": "/saved" };
    const destination = destinations[window.location.hash];
    if (destination) window.location.replace(destination);
    const supabase = createSupabaseBrowserClient();
    void supabase?.auth.getUser().then(async ({ data }) => {
      if (!data.user) return;
      const { data: profile } = await supabase.from("profiles").select("onboarding_completed_at").eq("id", data.user.id).maybeSingle();
      router.replace(profile?.onboarding_completed_at ? "/for-you" : "/onboarding");
    });
  }, [router]);

  return (
    <main className="landing-page">
      <header className="public-header landing-header"><Link href="/" aria-label="Quad home"><QuadLockup size={24} /></Link><nav><Link href="/explore">Explore</Link><Link href="/login" className="button-secondary">Sign in</Link></nav></header>
      <section className="landing-hero">
        <div className="landing-copy">
          <p className="eyebrow">FOR UCLA STUDENTS</p>
          <h1>Find your people.<br /><em>Find your place.</em></h1>
          <p className="landing-line">Explore UCLA clubs, keep your applications organized, and see dates clubs have published.</p>
          <div className="landing-actions"><Link className="button-primary" href="/login">Sign in with UCLA email</Link><Link className="landing-secondary" href="/explore">Browse clubs</Link></div>
          {clubs.length > 0 && <p className="landing-count">{clubs.length} clubs listed</p>}
          <p className="ucla-text-lockup">Built for UCLA students</p>
        </div>
        <LandingPreview />
      </section>
      <section className="how-ledger" aria-labelledby="how-title">
        <h2 id="how-title" className="visually-hidden">How Quad works</h2>
        <article><span>01</span><h3>Tell us what you’re into</h3><p>Major, interests and how much time you have. About a minute.</p></article>
        <article><span>02</span><h3>Find clubs to explore</h3><p>Use your interests and major to spot category overlap.</p></article>
        <article><span>03</span><h3>Track applications</h3><p>Keep your responses, documents and next steps together.</p></article>
      </section>
      <section className="landing-cta"><h2>Recruiting season moves fast.</h2><Link href="/login" className="button-primary">Sign in with UCLA email</Link></section>
      <footer className="public-footer"><span>© 2026 Quad</span><span>Independent student project. Not affiliated with or endorsed by UCLA.</span><div><Link href="/privacy">Privacy</Link></div></footer>
    </main>
  );
}

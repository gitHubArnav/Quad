import Link from "next/link";
import { QuadLockup } from "@/components/brand/QuadMark";

export default function PrivacyPage() {
  return (
    <main className="login-page">
      <header className="public-header"><Link href="/" aria-label="Quad home"><QuadLockup size={24} /></Link><Link href="/explore" className="button-secondary">Explore</Link></header>
      <article className="privacy-page">
        <p className="eyebrow">QUAD / PRIVACY</p><h1>Privacy</h1>
        <section><h2>What Quad stores</h2><p>Quad stores your account email, profile answers, saved and tracked clubs, notes, reminders, and events so the application tracker can work.</p></section>
        <section><h2>Google Calendar</h2><p>If you connect Google Calendar, Quad creates and manages a separate calendar named “Quad.” It does not read your other calendars. Calendar access can be disconnected in Settings.</p></section>
        <section><h2>Email and account access</h2><p>Quad uses your UCLA email for sign-in. Only addresses ending in @g.ucla.edu or @ucla.edu are accepted. Email reminders are optional and only available when configured.</p></section>
        <section><h2>Data controls</h2><p>There are no ads and Quad does not sell personal information. Account deletion and data export will be available in Settings after the account tools are configured.</p></section>
        <p className="privacy-owner-note">Draft privacy notice. Review this text before launch.</p>
      </article>
      <footer className="public-footer"><span>© 2026 Quad</span><span>Independent student project. Not affiliated with or endorsed by UCLA.</span><span>Privacy</span></footer>
    </main>
  );
}

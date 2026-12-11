"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useParams } from "next/navigation";
import { clubs as localClubs, type Club } from "@/lib/clubs";
import { loadPublicClubDirectory, removeSavedClubForCurrentUser, saveClubForCurrentUser } from "@/lib/quad-queries";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { slugify } from "@/lib/slug";

export default function ClubPage() {
  const { slug } = useParams<{ slug: string }>();
  const [club, setClub] = useState<Club | undefined>(() => localClubs.find((item) => item.id === slug || slugify(item.name) === slug));
  const [saved, setSaved] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    loadPublicClubDirectory().then((rows) => {
      const match = rows?.find((item) => item.id === slug || slugify(item.name) === slug) ?? localClubs.find((item) => item.id === slug || slugify(item.name) === slug);
      if (active) setClub(match);
    }).catch(() => {});
    const frame = window.requestAnimationFrame(() => {
      try {
        const current = JSON.parse(localStorage.getItem("quad:saved-clubs") ?? "[]") as string[];
        setSaved(current.includes(slug) || current.includes(localClubs.find((item) => item.id === slug || slugify(item.name) === slug)?.id ?? ""));
      } catch { /* keep unsaved */ }
    });
    return () => { active = false; window.cancelAnimationFrame(frame); };
  }, [slug]);

  async function toggleSaved() {
    const supabase = createSupabaseBrowserClient();
    const auth = supabase ? await supabase.auth.getUser() : null;
    if (!auth?.data.user) {
      setMessage("Sign in with your UCLA email to save clubs.");
      return;
    }
    const next = !saved;
    setSaved(next);
    try {
      const clubId = club?.id ?? slug;
      const current = JSON.parse(localStorage.getItem("quad:saved-clubs") ?? "[]") as string[];
      const updated = next ? [...new Set([...current, clubId])] : current.filter((id) => id !== clubId);
      localStorage.setItem("quad:saved-clubs", JSON.stringify(updated));
      if (next) await saveClubForCurrentUser(clubId);
      else await removeSavedClubForCurrentUser(clubId);
      setMessage(next ? "Added to My list." : "Removed from My list.");
    } catch { setMessage("Saved on this device. Account sync needs attention."); }
  }

  if (!club) return <main className="site-shell"><section className="club-detail"><Link className="back-link" href="/explore">← All clubs</Link><h1>Loading club information…</h1></section></main>;

  const membership = club.membershipType === "application" ? "Application" : club.membershipType === "open" ? "Open membership" : "Not listed yet";
  return (
    <main className="site-shell">
      <header className="topbar"><Link href="/for-you" className="wordmark" aria-label="Quad home">quad</Link><nav className="main-nav"><Link href="/explore">Explore</Link><Link href="/calendar">Calendar</Link><Link href="/saved">Saved</Link><Link href="/tracker">Tracker</Link></nav><Link href="/profile" className="profile-link">Profile</Link></header>
      <article className="club-detail">
        <Link className="back-link" href="/explore">← All clubs</Link>
        <p className="eyebrow club-detail-category">{club.groups.join(" · ")}</p>
        {club.logoUrl && <Image className="club-detail-logo" src={club.logoUrl} alt={`${club.name} logo`} width={72} height={72} unoptimized />}
        <h1>{club.name}</h1>
        {club.description && <section className="club-about" aria-labelledby="club-about-heading"><h2 id="club-about-heading">About</h2><p>{club.description}</p></section>}
        <dl className="club-detail-facts">
          {club.categoryTags.length > 0 && <div><dt>Categories</dt><dd>{club.categoryTags.join(", ")}</dd></div>}
          <div><dt>Membership</dt><dd>{membership}</dd></div>
          {club.commitment !== null && <div><dt>Time commitment</dt><dd>{club.commitment} hours / week · about {club.commitment * 10} per quarter</dd></div>}
          {club.applicationStatus && <div><dt>Application status</dt><dd>{club.applicationStatus.replaceAll("_", " ")}</dd></div>}
          {club.applicationDeadline && <div><dt>Deadline</dt><dd>{new Date(club.applicationDeadline).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}</dd></div>}
          {club.applicationType && <div><dt>Application type</dt><dd>{club.applicationType}</dd></div>}
          {club.lastVerifiedAt && <div><dt>Last verified</dt><dd>{new Date(`${club.lastVerifiedAt}T12:00:00`).toLocaleDateString("en-US", { dateStyle: "medium" })}</dd></div>}
        </dl>
        <div className="club-detail-links">
          <button type="button" className={`track-button${saved ? " is-tracked" : ""}`} onClick={toggleSaved}>{saved ? "Added ✓" : "Add to list +"}</button>
          {club.website && <a href={club.website} target="_blank" rel="noreferrer">Visit club website ↗</a>}
          {club.applyUrl && <a href={club.applyUrl} target="_blank" rel="noreferrer">Open application ↗</a>}
          <Link href={`/applications/${club.id}`}>Application workspace →</Link>
        </div>
        {message && <p className="auth-message" role="status">{message} {message.startsWith("Sign in") && <Link href="/login">Sign in</Link>}</p>}
      </article>
    </main>
  );
}

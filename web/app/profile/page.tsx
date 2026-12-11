"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { loadStudentProfile, saveStudentProfile, uploadStudentResume, type StudentProfile } from "@/lib/quad-queries";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type ProfileDraft = Omit<StudentProfile, "resume_path"> & { resume_path: string | null };
const emptyProfile: ProfileDraft = { full_name: "", email: "", graduation_year: null, major: "", minor: "", linkedin_url: "", portfolio_url: "", resume_path: null, reusable_answers: { background: "", leadership: "", why_clubs: "" } };
const answerFields = [
  ["background", "About me"],
  ["leadership", "Leadership or teamwork"],
  ["why_clubs", "Why I want to join a club"],
] as const;

export default function ProfilePage() {
  const [profile, setProfile] = useState<ProfileDraft>(emptyProfile);
  const [resumeName, setResumeName] = useState("");
  const [message, setMessage] = useState("Your profile saves on this device until you sign in.");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    const frame = window.requestAnimationFrame(() => {
      try {
        const local = localStorage.getItem("quad:student-profile");
        if (local) setProfile({ ...emptyProfile, ...JSON.parse(local) });
      } catch { /* keep a blank editable profile */ }
    });
    loadStudentProfile().then((saved) => {
      if (!active || !saved) return;
      setProfile({ ...emptyProfile, ...saved });
      setResumeName(saved.resume_path?.split("/").pop() ?? "");
      setMessage("Profile loaded from your Quad account.");
    }).catch(() => { if (active) setMessage("Could not load the account profile. Your local copy is still available."); });
    const supabase = createSupabaseBrowserClient();
    supabase?.auth.getUser().then(({ data }) => { if (active && data.user?.email) setProfile((current) => ({ ...current, email: data.user!.email! })); });
    return () => { active = false; window.cancelAnimationFrame(frame); };
  }, []);

  function update<K extends keyof ProfileDraft>(field: K, value: ProfileDraft[K]) {
    setProfile((current) => ({ ...current, [field]: value }));
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    localStorage.setItem("quad:student-profile", JSON.stringify(profile));
    try {
      const saved = await saveStudentProfile({
        full_name: profile.full_name,
        graduation_year: profile.graduation_year,
        major: profile.major,
        minor: profile.minor,
        linkedin_url: profile.linkedin_url,
        portfolio_url: profile.portfolio_url,
        reusable_answers: profile.reusable_answers,
      });
      setMessage(saved ? "Saved to your Quad account." : "Saved on this device. Sign in to sync across devices.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not sync. Your local copy is saved.");
    } finally { setBusy(false); }
  }

  async function attachResume(file?: File) {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) { setMessage("Choose a resume under 10 MB."); return; }
    if (!/^(application\/pdf|application\/msword|application\/vnd\.openxmlformats-officedocument\.wordprocessingml\.document)$/.test(file.type)) { setMessage("Attach a PDF or Word document."); return; }
    setResumeName(file.name);
    setMessage("Uploading your private resume…");
    try {
      const path = await uploadStudentResume(file);
      update("resume_path", path);
      setMessage("Resume uploaded to your private Quad profile.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Resume upload needs a signed-in account and Supabase storage.");
    }
  }

  async function copy(value: string) {
    if (!value) return;
    await navigator.clipboard.writeText(value);
    setMessage("Copied to clipboard.");
  }

  return (
    <main className="site-shell">
      <header className="topbar">
        <Link href="/" className="wordmark" aria-label="Quad home">quad</Link>
        <nav className="main-nav"><Link href="/explore">Explore</Link><Link href="/saved">My list</Link><Link href="/tracker">Applications</Link></nav>
        <Link href="/login" className="profile-link">Account <span aria-hidden="true">↗</span></Link>
      </header>
      <section className="profile-page">
        <p className="eyebrow">COMMON INFO</p>
        <h1>Your application profile</h1>
        <p className="profile-intro">Add your details once. Use them in club applications when you’re ready.</p>
        <form className="profile-form" onSubmit={save}>
          <label htmlFor="profile-name">Full name</label><input id="profile-name" value={profile.full_name} onChange={(e) => update("full_name", e.target.value)} autoComplete="name" />
          <label htmlFor="profile-email">UCLA email</label><div className="copy-field"><input id="profile-email" value={profile.email} onChange={(e) => update("email", e.target.value)} placeholder="name@g.ucla.edu" type="email" /><button type="button" onClick={() => copy(profile.email)}>Copy</button></div>
          <div className="profile-two-col">
            <div><label htmlFor="grad-year">Graduation year</label><input id="grad-year" type="number" min="2020" max="2100" value={profile.graduation_year ?? ""} onChange={(e) => update("graduation_year", e.target.value ? Number(e.target.value) : null)} /></div>
            <div><label htmlFor="major">Major(s)</label><input id="major" value={profile.major} onChange={(e) => update("major", e.target.value)} placeholder="e.g. Economics, Computer Science" /></div>
          </div>
          <label htmlFor="minor">Minor(s)</label><input id="minor" value={profile.minor} onChange={(e) => update("minor", e.target.value)} />
          <label htmlFor="linkedin">LinkedIn URL</label><div className="copy-field"><input id="linkedin" type="url" value={profile.linkedin_url} onChange={(e) => update("linkedin_url", e.target.value)} placeholder="https://linkedin.com/in/…" /><button type="button" onClick={() => copy(profile.linkedin_url)}>Copy</button></div>
          <label htmlFor="portfolio">Portfolio or website</label><div className="copy-field"><input id="portfolio" type="url" value={profile.portfolio_url} onChange={(e) => update("portfolio_url", e.target.value)} placeholder="https://…" /><button type="button" onClick={() => copy(profile.portfolio_url)}>Copy</button></div>
          <label htmlFor="resume">Resume / CV (PDF or Word, up to 10 MB)</label><input id="resume" type="file" accept=".pdf,.doc,.docx" onChange={(e) => attachResume(e.target.files?.[0])} />{resumeName && <p className="file-name">Attached: {resumeName}</p>}
          <div className="reusable-answers">
            <h2>Reusable answers</h2><p>Keep a few starting points. Review and tailor each one to the club’s prompt.</p>
            {answerFields.map(([key, label]) => <div key={key}><label htmlFor={`answer-${key}`}>{label}</label><textarea id={`answer-${key}`} rows={4} value={profile.reusable_answers[key] ?? ""} onChange={(e) => update("reusable_answers", { ...profile.reusable_answers, [key]: e.target.value })} /><span className="word-count">{(profile.reusable_answers[key] ?? "").trim() ? (profile.reusable_answers[key] ?? "").trim().split(/\s+/).length : 0} words</span></div>)}
          </div>
          <button className="auth-submit" type="submit" disabled={busy}>{busy ? "Saving…" : "Save profile"}</button>
          <p className="auth-message" role="status">{message}</p>
        </form>
      </section>
    </main>
  );
}

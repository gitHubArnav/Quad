"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createApplicationFileUrl, loadClubAdminDashboard } from "@/lib/quad-queries";

type ClubWithApplications = {
  id: string;
  name: string;
  applications: { id: string; status: string; created_at: string; applicant?: { email: string; major: string | null; resume_path: string | null }; files: { id: string; file_name: string; storage_path: string }[]; answers: { prompt: string; answer: string }[] }[];
};

export default function ClubDashboardPage() {
  const [clubs, setClubs] = useState<ClubWithApplications[]>([]);
  const [message, setMessage] = useState("Loading your club applications…");

  async function openPrivateFile(path: string) {
    const tab = window.open("about:blank", "_blank");
    try {
      const url = await createApplicationFileUrl(path);
      if (tab) tab.location.href = url;
    } catch {
      tab?.close();
      setMessage("Could not open that private application file.");
    }
  }

  useEffect(() => {
    let active = true;
    loadClubAdminDashboard().then((rows) => {
      if (!active) return;
      setClubs(rows as ClubWithApplications[]);
      setMessage(rows.length ? "" : "No clubs are assigned to this account yet.");
    }).catch((error: unknown) => {
      if (active) setMessage(error instanceof Error ? error.message : "Could not load applications.");
    });
    return () => { active = false; };
  }, []);

  return (
    <main className="site-shell">
      <header className="topbar">
        <Link href="/" className="wordmark" aria-label="Quad home">quad</Link>
        <nav className="main-nav"><Link href="/explore">Explore</Link><Link href="/login">Account</Link></nav>
        <span className="ucla-label">CLUB ADMIN</span>
      </header>
      <section className="admin-dashboard">
        <p className="eyebrow">CLUB WORKSPACE</p>
        <h1>Applications</h1>
        <p className="admin-intro">Review students who applied to clubs assigned to your account.</p>
        {message && <p className="empty-list">{message}</p>}
        {clubs.map((club) => (
          <section className="admin-club" key={club.id}>
            <div className="admin-club-heading"><h2>{club.name}</h2><span>{club.applications.length} {club.applications.length === 1 ? "application" : "applications"}</span></div>
            {club.applications.length ? <div className="admin-applicants">{club.applications.map((application) => (
              <article className="admin-applicant" key={application.id}>
                <div><strong>{application.applicant?.email ?? "UCLA student"}</strong><span>{application.applicant?.major || "Major not provided"}</span></div>
                <span className="application-status">{application.status.replaceAll("_", " ")}</span>
                <time dateTime={application.created_at}>{new Date(application.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</time>
                {(application.applicant?.resume_path || application.files.length > 0) && <div className="admin-files">{application.applicant?.resume_path && <button type="button" onClick={() => openPrivateFile(application.applicant?.resume_path as string)}>Profile resume ↗</button>}{application.files.map((file) => <button type="button" key={file.id} onClick={() => openPrivateFile(file.storage_path)}>{file.file_name} ↗</button>)}</div>}
                {application.answers.length > 0 && <div className="admin-answers">{application.answers.map((item, index) => <div key={`${application.id}-${index}`}><strong>{item.prompt}</strong><p>{item.answer}</p></div>)}</div>}
              </article>
            ))}</div> : <p className="empty-list">No applications yet.</p>}
          </section>
        ))}
      </section>
    </main>
  );
}

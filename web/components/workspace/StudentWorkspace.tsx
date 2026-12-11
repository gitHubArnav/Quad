"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { Club } from "@/lib/clubs";
import { clubs as importedClubs } from "@/lib/clubs";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { loadMySavedClubs, loadMyTrackerEntries, loadPublicClubDirectory, removeSavedClubForCurrentUser, stopTrackingClub, updateTrackerNote, updateTrackerStatus } from "@/lib/quad-queries";
import { majorTaxonomy } from "@/lib/taxonomy";

type Entry = { id: string; club_id: string; pipeline: "application" | "open"; status: string; result_outcome: string | null; notes: string; updated_at: string };
type Mode = "saved" | "tracker" | "for-you";
const entryStages = (entry: Entry) => entry.pipeline === "application" ? ["interested", "applied", "coffee_chat", "interview"] : ["interested", "attended", "member"];
const label = (v: string) => v.replaceAll("_", " ").replace(/^./, (x) => x.toUpperCase());

export function StudentWorkspace({ mode }: { mode: Mode }) {
  const [directory, setDirectory] = useState<Club[]>(importedClubs);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);
  const [signedIn, setSignedIn] = useState(false);
  const [message, setMessage] = useState("");
  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [clubResult, savedResult, trackerResult] = await Promise.allSettled([loadPublicClubDirectory(), loadMySavedClubs(), loadMyTrackerEntries()]);
      const sb = createSupabaseBrowserClient();
      if (sb) { const { data } = await sb.auth.getUser(); setSignedIn(Boolean(data.user)); }
      if (clubResult.status === "fulfilled" && clubResult.value?.length) setDirectory(clubResult.value);
      if (savedResult.status === "fulfilled" && savedResult.value) setSavedIds(savedResult.value.map((row) => row.club_id));
      else if (typeof window !== "undefined") {
        try { const local = JSON.parse(localStorage.getItem("quad:saved-clubs") ?? "[]"); if (Array.isArray(local) && local.every((id) => typeof id === "string")) setSavedIds(local); } catch { /* ignore invalid local cache */ }
      }
      if (trackerResult.status === "fulfilled" && trackerResult.value) setEntries(trackerResult.value as Entry[]);
      if (savedResult.status === "rejected" || trackerResult.status === "rejected") setMessage("Some account data could not be loaded. Check that you have applied the latest Supabase migrations.");
    } catch { setMessage("Quad could not reach the account database. Check your connection and Supabase setup."); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { const timer = window.setTimeout(() => void refresh(), 0); return () => window.clearTimeout(timer); }, [refresh]);
  const saved = directory.filter((club) => savedIds.includes(club.id));
  const title = mode === "saved" ? "My list" : mode === "tracker" ? "Applications" : "For you";
  const description = mode === "saved" ? "Clubs you want to keep close while you decide." : mode === "tracker" ? "Keep each application and follow-up in one place." : "A starting point based on the interests and clubs you save.";
  const orderedEntries = [...entries].sort((a, b) => entryStages(a).indexOf(a.status) - entryStages(b).indexOf(b.status));

  async function changeStatus(entry: Entry, value: string) {
    try {
      await updateTrackerStatus(entry.id, value);
      setEntries((current) => current.map((item) => item.id === entry.id ? { ...item, status: value } : item));
    } catch { setMessage("Could not update the application status. Make sure the database migration is installed."); }
  }

  async function setOutcome(entry: Entry, outcome: string) {
    try {
      await updateTrackerStatus(entry.id, "result", outcome);
      setEntries((current) => current.map((item) => item.id === entry.id ? { ...item, status: "result", result_outcome: outcome } : item));
    } catch { setMessage("Could not save the outcome. Make sure the latest database migration is installed."); }
  }

  async function remove(entry: Entry) {
    try { await stopTrackingClub(entry.id); setEntries((all) => all.filter((item) => item.id !== entry.id)); setSavedIds((all) => all.filter((id) => id !== entry.club_id)); }
    catch { setMessage("Could not remove this application from your account."); }
  }

  return <>
    <header className="workspace-heading"><div><p className="eyebrow">QUAD / UCLA</p><h1>{title}</h1><p>{description}</p></div>{mode === "saved" && <span className="workspace-count">{saved.length} saved</span>}</header>
    {message && <p className="workspace-notice" role="status">{message}</p>}
    {!signedIn && <p className="workspace-notice">Sign in with your UCLA account to sync this page across devices. <Link href="/login">Sign in →</Link></p>}
      {loading ? <p className="workspace-empty">Loading your clubs…</p> : mode === "saved" ? saved.length ? <div className="workspace-list">{saved.map((club) => <article className="workspace-row" key={club.id}><div className="workspace-row-main"><span className="workspace-category">{club.groups.join(" · ")}</span><h2><Link href={`/clubs/${club.id}`}>{club.name}</Link></h2><p>{club.description || "Club description has not been provided yet."}</p><div className="workspace-meta">{club.membershipType === "open" ? "Open membership" : club.membershipType === "application" ? "Application" : "Membership type not listed"}{club.applicationDeadline && <> · Due {new Date(club.applicationDeadline).toLocaleDateString()}</>}</div></div><div className="workspace-row-actions"><Link href={`/applications/${club.id}`}>Start application →</Link><button onClick={async () => { try { await removeSavedClubForCurrentUser(club.id); setSavedIds((all) => all.filter((id) => id !== club.id)); } catch { setMessage("Could not remove this club from your list."); } }}>Remove</button></div></article>)}</div> : <section className="workspace-empty"><h2>Your list is empty for now.</h2><p>Save clubs from Explore to keep their details together and begin an application when one is available.</p><Link href="/explore" className="workspace-primary">Explore clubs →</Link></section>
      : mode === "tracker" ? orderedEntries.length ? <div className="workspace-list">{orderedEntries.map((entry) => { const club = directory.find((item) => item.id === entry.club_id); if (!club) return null; return <article className="workspace-row" key={entry.id}><div className="workspace-row-main"><span className="workspace-category">{entry.pipeline === "application" ? "APPLICATION" : "OPEN MEMBERSHIP"}</span><h2><Link href={`/clubs/${club.id}`}>{club.name}</Link></h2>{entry.status === "result" ? <><div className="workspace-meta">Result: {label(entry.result_outcome ?? "pending")}</div><button className="workspace-text-button" onClick={() => void changeStatus(entry,"interested")}>Reopen application</button></> : <label className="workspace-field">Status<select value={entry.status} onChange={(event) => void changeStatus(entry, event.target.value)}>{entryStages(entry).map((stage) => <option value={stage} key={stage}>{label(stage)}</option>)}</select></label>}{entry.pipeline === "application" && <label className="workspace-field">Record an outcome<select value={entry.status === "result" ? entry.result_outcome ?? "" : ""} onChange={(event) => { if (event.target.value) void setOutcome(entry, event.target.value); }}><option value="">Choose if you received a decision</option>{["accepted","waitlisted","rejected","withdrawn"].map((outcome) => <option key={outcome}>{outcome}</option>)}</select></label>}<label className="workspace-field">My notes<textarea defaultValue={entry.notes} onBlur={(event) => updateTrackerNote(entry.id, event.target.value).catch(() => setMessage("Your note could not be synced."))} placeholder="Keep a note about your next step" rows={2} /></label><Link href={`/applications/${club.id}`}>Open application workspace →</Link></div><button className="workspace-text-button" onClick={() => void remove(entry)}>Remove</button></article>; })}</div> : <section className="workspace-empty"><h2>No applications in progress.</h2><p>Add a club to your list, then open its application workspace to prepare your materials and track progress.</p><Link href="/explore" className="workspace-primary">Explore clubs →</Link></section>
      : <ForYou saved={saved} directory={directory} />}
  </>;
}

function ForYou({ saved, directory }: { saved: Club[]; directory: Club[] }) {
  const [major, setMajor] = useState("");
  const [profile, setProfile] = useState<{ majors?: string[]; interests?: string[] } | null>(null);
  useEffect(() => { const sb = createSupabaseBrowserClient(); if (!sb) return; void sb.auth.getUser().then(async ({ data }) => { if (!data.user) return; const { data: p } = await sb.from("profiles").select("majors,interests").eq("id", data.user.id).maybeSingle(); setProfile(p); }); }, []);
  const interests = (profile?.interests ?? []).map((x) => x.toLowerCase());
  const recommendations = directory.filter((club) => !saved.some((item) => item.id === club.id)).map((club) => {
    const selectedMajors = [...new Set([major, ...(profile?.majors ?? [])].filter(Boolean))];
    const mappings = selectedMajors.map((name) => majorTaxonomy.find((item) => item.name === name)).filter(Boolean);
    const taxonomyHits = mappings.flatMap((mapping) => mapping!.categories.filter((category) => club.groups.includes(category)));
    const interestHits = [...club.groups, ...club.categoryTags, ...club.majors].filter((x) => interests.some((value) => x.toLowerCase().includes(value) || value.includes(x.toLowerCase())));
    const matched = [...new Set([...taxonomyHits, ...interestHits])];
    return { club, matched };
  }).sort((a, b) => b.matched.length - a.matched.length || a.club.name.localeCompare(b.club.name)).slice(0, 6);
  return <section className="recommendation-area"><div className="recommendation-controls"><label className="workspace-field">Your major<select value={major} onChange={(event) => setMajor(event.target.value)}><option value="">Choose a major</option>{majorTaxonomy.map((item) => <option key={item.name}>{item.name}</option>)}</select></label><p>Major matches use the broad category mapping in the project brief. Clubs have not confirmed major preferences.</p></div><div className="workspace-list">{recommendations.map(({ club, matched }) => <article className="workspace-row recommendation-row" key={club.id}><div className="workspace-row-main"><span className="workspace-category">{club.groups.join(" · ")}</span><h2><Link href={`/clubs/${club.id}`}>{club.name}</Link></h2><p>{club.description || "Club description has not been provided yet."}</p><div className="workspace-meta">{matched.length ? `Category overlap: ${[...new Set(matched)].join(", ")}` : "Explore this organization"}</div></div><Link href={`/clubs/${club.id}`} className="workspace-row-link">Details →</Link></article>)}</div></section>;
}

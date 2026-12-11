"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { clubs as localClubs, type Club } from "@/lib/clubs";
import {
  createApplicationFileUrl,
  loadApplicationWorkspace,
  loadPublicClubDirectory,
  saveApplicationAnswer,
  saveApplicationChecklist,
  saveApplicationNote,
  saveApplicationStatus,
  uploadApplicationFile,
  type StudentProfile,
} from "@/lib/quad-queries";

type AppStatus = "saved" | "drafting" | "ready" | "submitted" | "interview" | "accepted" | "rejected";
type UploadedFile = { id?: string; file_name: string; storage_path?: string; content_type?: string; size_bytes?: number };
type WorkspaceState = { status: AppStatus; answers: Record<string, string>; checklist: Record<string, boolean>; note: string; submittedAt: string; files: UploadedFile[] };
const emptyWorkspace: WorkspaceState = { status: "saved", answers: {}, checklist: {}, note: "", submittedAt: "", files: [] };
const prepItems = ["Resume or CV ready", "Short answers reviewed", "Recommendation or references checked", "Deadline and info session noted"];
const reusableAnswerKeys = [["background", "About me"], ["leadership", "Leadership"], ["why_clubs", "Why I want to join"]] as const;
const statusOptions: AppStatus[] = ["saved", "drafting", "ready", "submitted", "interview", "accepted", "rejected"];
const statusLabels: Record<AppStatus, string> = { saved: "Saved", drafting: "Drafting", ready: "Ready", submitted: "Submitted", interview: "Interview", accepted: "Accepted", rejected: "Not selected" };

function wordCount(value: string) { return value.trim() ? value.trim().split(/\s+/).length : 0; }
function formatDeadline(value: string) {
  const deadline = new Date(value);
  return `Due ${deadline.toLocaleDateString("en-US", { month: "short", day: "numeric" })} · ${deadline.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`;
}

export default function ApplicationWorkspacePage() {
  const params = useParams<{ clubId: string }>();
  const clubId = params.clubId;
  const [club, setClub] = useState<Club | undefined>(() => localClubs.find((item) => item.id === clubId));
  const [workspace, setWorkspace] = useState<WorkspaceState>(emptyWorkspace);
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [applicationId, setApplicationId] = useState("");
  const [prompts, setPrompts] = useState<{ id: string; prompt: string; required: boolean; max_words: number | null }[]>([]);
  const [requirements, setRequirements] = useState<{ id: string; title: string; required: boolean }[]>([]);
  const [synced, setSynced] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);

  const localKey = `quad:application:${clubId}`;
  const answersComplete = prompts.length ? prompts.filter((prompt) => prompt.required).every((prompt) => Boolean(workspace.answers[prompt.id]?.trim())) : true;
  const checklistComplete = requirements.length ? requirements.filter((item) => item.required).every((item) => workspace.checklist[item.id]) : true;
  const completedPrompts = prompts.filter((prompt) => Boolean(workspace.answers[prompt.id]?.trim())).length;
  const completedRequirements = requirements.filter((item) => workspace.checklist[item.id]).length;
  const progressText = useMemo(() => {
    const total = prompts.length + requirements.length;
    return total ? `${completedPrompts + completedRequirements}/${total} items complete` : "No application prompts or requirements have been published.";
  }, [prompts.length, requirements.length, completedPrompts, completedRequirements]);

  useEffect(() => {
    let active = true;
    const frame = window.requestAnimationFrame(() => {
      try {
        const local = localStorage.getItem(localKey);
        if (local) setWorkspace({ ...emptyWorkspace, ...JSON.parse(local) });
        const savedProfile = localStorage.getItem("quad:student-profile");
        if (savedProfile) setProfile(JSON.parse(savedProfile) as StudentProfile);
      } catch { /* keep an empty workspace */ }
    });
    loadPublicClubDirectory().then((rows) => {
      if (active) setClub(rows?.find((item) => item.id === clubId) ?? localClubs.find((item) => item.id === clubId));
    }).catch(() => {});
    loadApplicationWorkspace(clubId).then((data) => {
      if (!active || !data) return;
      setApplicationId(data.application.id);
      setWorkspace((current) => ({
        ...current,
        status: data.application.status as AppStatus,
        note: data.application.note ?? current.note,
        submittedAt: data.application.submitted_at ?? "",
        answers: { ...current.answers, ...data.answers },
        checklist: { ...current.checklist, ...data.checklist },
        files: data.files,
      }));
      setPrompts(data.prompts);
      setRequirements(data.requirements);
      setProfile(data.profile);
      setSynced(true);
    }).catch(() => { if (active) setMessage("Could not load account data. Your saved device copy is still available."); });
    return () => { active = false; window.cancelAnimationFrame(frame); };
  }, [clubId, localKey]);

  useEffect(() => { localStorage.setItem(localKey, JSON.stringify(workspace)); }, [localKey, workspace]);

  function changeAnswer(promptId: string, answer: string) {
    setWorkspace((current) => ({ ...current, answers: { ...current.answers, [promptId]: answer }, status: current.status === "saved" ? "drafting" : current.status }));
  }

  async function saveAnswer(promptId: string) {
    if (!applicationId) return;
    try {
      await saveApplicationAnswer(applicationId, promptId, workspace.answers[promptId] ?? "");
      if (workspace.status === "saved") await setStatus("drafting");
      setSynced(true);
    }
    catch { setMessage("Answer saved on this device; account sync needs attention."); }
  }

  async function setStatus(status: AppStatus, submitted = false) {
    const submittedAt = submitted ? new Date().toISOString() : workspace.submittedAt;
    setWorkspace((current) => ({ ...current, status, submittedAt }));
    localStorage.setItem("quad:application-statuses", JSON.stringify({ ...JSON.parse(localStorage.getItem("quad:application-statuses") || "{}"), [clubId]: status }));
    if (applicationId) {
      try { await saveApplicationStatus(applicationId, status, submitted); }
      catch { setMessage("Status saved on this device; account sync needs attention."); }
    }
  }

  async function toggleRequirement(requirementId: string, completed: boolean) {
    setWorkspace((current) => ({ ...current, checklist: { ...current.checklist, [requirementId]: completed } }));
    if (applicationId) {
      try { await saveApplicationChecklist(applicationId, requirementId, completed); }
      catch { setMessage("Checklist saved on this device; account sync needs attention."); }
    }
  }

  async function attachFile(file?: File) {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) { setMessage("Choose a file under 10 MB."); return; }
    if (!/^(application\/pdf|application\/msword|application\/vnd\.openxmlformats-officedocument\.wordprocessingml\.document)$/.test(file.type)) { setMessage("Attach a PDF or Word document."); return; }
    if (!applicationId) { setMessage("Sign in with your UCLA Google account to upload files privately."); return; }
    setBusy(true);
    try {
      const uploaded = await uploadApplicationFile(applicationId, file);
      setWorkspace((current) => ({ ...current, files: [...current.files, uploaded] }));
      setMessage("File attached to this application.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not upload the file."); }
    finally { setBusy(false); }
  }

  async function openFile(file: UploadedFile) {
    if (!file.storage_path) { setMessage("Sign in to download this private file."); return; }
    try { window.open(await createApplicationFileUrl(file.storage_path), "_blank", "noopener,noreferrer"); }
    catch { setMessage("Could not open the private file."); }
  }

  async function insertAnswer(promptId: string, key: string) {
    const answer = profile?.reusable_answers?.[key] ?? "";
    if (!answer) { setMessage("Add a reusable answer in your application profile first."); return; }
    changeAnswer(promptId, answer);
    if (applicationId) {
      try { await saveApplicationAnswer(applicationId, promptId, answer); }
      catch { setMessage("Answer inserted. Account sync needs attention."); }
    }
  }

  function saveLocalNote(note: string) {
    setWorkspace((current) => ({ ...current, note }));
  }

  async function syncApplicationNote() {
    if (!applicationId) return;
    try { await saveApplicationNote(applicationId, workspace.note); }
    catch { setMessage("Note saved on this device; account sync needs attention."); }
  }

  if (!club) return <main className="site-shell"><section className="application-page"><Link href="/explore">← Club directory</Link><h1>Club not found</h1></section></main>;

  return (
    <main className="site-shell">
      <header className="topbar"><Link href="/" className="wordmark">quad</Link><nav className="main-nav"><Link href="/explore">Explore</Link><Link href="/calendar">Calendar</Link><Link href="/saved">My list</Link><Link href="/tracker">Applications</Link></nav><Link href="/profile" className="profile-link">Profile ↗</Link></header>
      <section className="application-page">
        <Link className="back-link" href="/saved">← My list</Link>
        <p className="eyebrow app-club-category">{club.groups.join(" · ")}</p>
        <h1>{club.name}</h1>
        <div className="application-overview">
          <div><span className={`application-pill ${club.membershipType === "open" ? "status-open" : `status-${club.applicationStatus ?? "unknown"}`}`}>{club.membershipType === "open" ? "Open membership" : club.applicationStatus === "open" ? "Open now" : club.applicationStatus === "rolling" ? "Rolling" : club.applicationStatus === "opening_soon" ? "Opening soon" : club.applicationStatus === "closed" ? "Closed" : "Application info not published"}</span><span className="app-status-label">Your status: {statusLabels[workspace.status]}</span></div>
          {club.applicationDeadline && <p className="club-deadline">{formatDeadline(club.applicationDeadline)}</p>}
          {club.applyUrl && <a className="club-apply-link" href={club.applyUrl} target="_blank" rel="noreferrer">Open club application ↗</a>}
        </div>
        <div className="application-progress"><strong>{progressText}</strong><label htmlFor="app-status">Application status</label><select id="app-status" value={workspace.status} onChange={(event) => setStatus(event.target.value as AppStatus)}>{statusOptions.map((status) => <option value={status} key={status}>{statusLabels[status]}</option>)}</select></div>

        <section className="app-work-section">
          <div className="app-section-heading"><p className="eyebrow">YOUR DETAILS</p><h2>Application profile</h2><Link href="/profile">Review profile →</Link></div>
          <div className="profile-summary">
            <div><span>Name</span><strong>{profile?.full_name || "Add your name"}</strong></div>
            <div><span>Email</span><strong>{profile?.email || "Sign in with UCLA Google"}</strong></div>
            <div><span>Major / year</span><strong>{[profile?.major, profile?.graduation_year].filter(Boolean).join(" · ") || "Add major and graduation year"}</strong></div>
            <div><span>Resume</span><strong>{profile?.resume_path ? "Saved in profile" : "No resume saved"}</strong></div>
          </div>
        </section>

        <section className="app-work-section">
          <div className="app-section-heading"><p className="eyebrow">CLUB QUESTIONS</p><h2>Application prompts</h2></div>
          {prompts.length ? prompts.map((prompt, index) => <article className="application-prompt" key={prompt.id}>
            <label htmlFor={`prompt-${prompt.id}`}><span>{String(index + 1).padStart(2, "0")}</span>{prompt.prompt}{prompt.required && <em>Required</em>}</label>
            <textarea id={`prompt-${prompt.id}`} rows={6} value={workspace.answers[prompt.id] ?? ""} onChange={(event) => changeAnswer(prompt.id, event.target.value)} onBlur={() => saveAnswer(prompt.id)} />
            <div className="prompt-tools"><span className={prompt.max_words && wordCount(workspace.answers[prompt.id] ?? "") > prompt.max_words ? "over-limit" : ""}>{wordCount(workspace.answers[prompt.id] ?? "")} words{prompt.max_words ? ` / ${prompt.max_words} max` : ""}</span><div>{reusableAnswerKeys.map(([key, label]) => <button type="button" key={key} onClick={() => insertAnswer(prompt.id, key)}>Insert {label}</button>)}</div></div>
          </article>) : <p className="app-empty-note">This club has not published application prompts yet. Add answers here once the club shares them.</p>}
        </section>

        <section className="app-work-section">
          <div className="app-section-heading"><p className="eyebrow">REQUIREMENTS</p><h2>Preparation checklist</h2></div>
          {requirements.length ? <div className="app-checklist">{requirements.map((item) => <label key={item.id}><input type="checkbox" checked={Boolean(workspace.checklist[item.id])} onChange={(event) => toggleRequirement(item.id, event.target.checked)} /><span>{item.title}{item.required && <em>Required</em>}</span></label>)}</div> : <><p className="app-empty-note">The club has not listed requirements. These optional reminders are just for your planning.</p><div className="app-checklist">{prepItems.map((item, index) => <label key={item}><input type="checkbox" checked={Boolean(workspace.checklist[`prep-${index}`])} onChange={(event) => setWorkspace((current) => ({ ...current, checklist: { ...current.checklist, [`prep-${index}`]: event.target.checked } }))} /><span>{item}</span></label>)}</div></>}
        </section>

        <section className="app-work-section">
          <div className="app-section-heading"><p className="eyebrow">SUPPORTING FILES</p><h2>Resume and attachments</h2></div>
          <p className="app-empty-note">PDF and Word files up to 10 MB. Files upload privately to your Quad account.</p>
          <label className="file-picker" htmlFor="app-file">Add a resume or attachment</label><input id="app-file" className="visually-hidden" type="file" accept=".pdf,.doc,.docx" multiple onChange={async (event) => { for (const file of Array.from(event.target.files ?? [])) await attachFile(file); event.target.value = ""; }} disabled={busy} />
          {workspace.files.length > 0 && <ul className="application-files">{workspace.files.map((file, index) => <li key={file.id ?? `${file.file_name}-${index}`}><button type="button" onClick={() => openFile(file)}>{file.file_name}</button></li>)}</ul>}
          {!synced && <p className="app-signin-hint"><Link href="/login">Sign in with your UCLA account</Link> to securely upload and sync application files.</p>}
        </section>

        <section className="app-work-section">
          <div className="app-section-heading"><p className="eyebrow">YOUR NOTES</p><h2>Keep a reminder</h2></div>
          <textarea className="application-note" rows={3} value={workspace.note} onChange={(event) => saveLocalNote(event.target.value)} onBlur={syncApplicationNote} placeholder="People to contact, questions to ask, or next steps" />
        </section>

        <div className="application-submit-row">
          <span>{synced ? "Synced to your Quad account" : "Draft saved on this device"}{workspace.submittedAt ? ` · Submitted ${new Date(workspace.submittedAt).toLocaleString()}` : ""}</span>
          <button type="button" className="review-submit" onClick={() => setReviewOpen(true)} disabled={workspace.status === "submitted" || workspace.status === "accepted" || workspace.status === "rejected"}>Review &amp; submit</button>
        </div>
        {message && <p className="auth-message" role="status">{message}</p>}
      </section>
      {reviewOpen && <div className="review-backdrop"><section className="review-dialog" role="dialog" aria-modal="true" aria-labelledby="review-title"><p className="eyebrow">FINAL CHECK</p><h2 id="review-title">Mark this application submitted?</h2><p>Quad will save the submission status and timestamp. You still need to submit the club’s official form if one is linked.</p><ul><li>{completedPrompts} of {prompts.length} club prompts answered</li><li>{completedRequirements} of {requirements.length} club requirements checked</li></ul>{!answersComplete || !checklistComplete ? <p className="review-warning">Some required items are still incomplete. You can continue, but review them first.</p> : null}<div><button type="button" onClick={() => setReviewOpen(false)}>Keep editing</button><button className="review-submit" type="button" onClick={async () => { await setStatus("submitted", true); setReviewOpen(false); }}>Mark as submitted</button></div></section></div>}
    </main>
  );
}

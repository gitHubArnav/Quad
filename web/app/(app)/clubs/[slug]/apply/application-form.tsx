"use client";
import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import type { ClubSummary } from "@/lib/types";
import { saveClubApplication } from "@/app/(app)/actions/applications";
import { registerResumeDocument } from "@/app/(app)/actions/recruitment";
import { createClient } from "@/lib/supabase/client";
import type { ActionResult } from "@/lib/types";
import { ApplicationProgress, countRequiredAnswers } from "@/components/applications/ApplicationProgress";
import { countWords, sanitizeAnswerHtml } from "@/lib/application-progress";
import { Button } from "@/components/ui/Button";
import { HoldToConfirmButton } from "@/components/ui/HoldToConfirmButton";

type Prompt = { id: string; prompt: string; required: boolean; maxWords: number | null; instructions?: string | null; trackId?: string | null };
type Track = { id: string; name: string };
type ResumeDocument = { id: string; name: string; isDefault: boolean };
type PreviousAnswer = { id: string; prompt: string; answer: string };
const initial: ActionResult<{ status: "draft" | "submitted"; saved: boolean }> = { ok: true, data: { status: "draft", saved: false } };

function AnswerEditor({ index, initialValue, onChange }: { index: number; initialValue: string; onChange: (html: string) => void }) {
  const editor = useRef<HTMLDivElement>(null);
  const [initialHtml] = useState(() => ({ __html: sanitizeAnswerHtml(initialValue) }));
  const sync = () => onChange(editor.current?.innerHTML ?? "");
  return (
    <div className="overflow-hidden rounded-sm border border-rule-strong bg-surface">
      <div role="toolbar" aria-label={`Format answer to question ${index + 1}`} className="flex flex-wrap gap-1 border-b border-rule bg-surface-sunken p-2">
        {([["bold", "B"], ["italic", "I"], ["underline", "U"]] as const).map(([cmd, label]) => (
          <button
            key={cmd}
            type="button"
            aria-label={cmd === "bold" ? "Bold" : cmd === "italic" ? "Italic" : "Underline"}
            title={cmd === "bold" ? "Bold (⌘/Ctrl+B)" : cmd === "italic" ? "Italic (⌘/Ctrl+I)" : "Underline (⌘/Ctrl+U)"}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              editor.current?.focus();
              document.execCommand(cmd);
              sync();
            }}
            className="min-w-9 rounded-sm border border-rule px-2 py-1 text-sm hover:bg-white"
          >
            {label}
          </button>
        ))}
      </div>
      <div
        ref={editor}
        contentEditable
        role="textbox"
        aria-label={`Answer to question ${index + 1}`}
        aria-multiline="true"
        suppressContentEditableWarning
        onInput={(e) => {
          const html = e.currentTarget.innerHTML;
          onChange(html);
        }}
        onPaste={(e) => {
          e.preventDefault();
          const text = e.clipboardData.getData("text/plain");
          document.execCommand("insertText", false, text);
          sync();
        }}
        dangerouslySetInnerHTML={initialHtml}
        className="min-h-32 p-3 text-[14px] leading-6 outline-none"
      />
    </div>
  );
}

export function ApplicationForm({ club, prompts, tracks = [], initialTracks = [], initialLinks = [], documents = [], previousAnswers = [], initialAnswers, resumeName }: { club: ClubSummary; prompts: Prompt[]; tracks?: Track[]; initialTracks?: string[]; initialLinks?: string[]; documents?: ResumeDocument[]; previousAnswers?: PreviousAnswer[]; initialAnswers: Record<string, string>; resumeName: string | null }) {
  const [state, setState] = useState(initial);
  const [answers, setAnswers] = useState(initialAnswers);
  const [selectedTracks, setSelectedTracks] = useState(initialTracks);
  const [answerVersions, setAnswerVersions] = useState<Record<string, number>>({});
  const [links, setLinks] = useState(initialLinks.length ? initialLinks : [""]);
  const visiblePrompts = prompts.filter((prompt) => !prompt.trackId || selectedTracks.includes(prompt.trackId));
  const [pendingIntent, setPendingIntent] = useState<"draft" | "submit" | null>(null);
  const pending = pendingIntent !== null;
  const submitting = useRef(false);
  const submitButton = useRef<HTMLButtonElement>(null);
  const submitted = state.ok && state.data.saved && state.data.status === "submitted";
  const progress = countRequiredAnswers(visiblePrompts, answers);
  const overWordLimit = visiblePrompts.some((prompt) => prompt.maxWords !== null && countWords(answers[prompt.id] ?? "") > prompt.maxWords);
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting.current || submitted || overWordLimit) return;
    submitting.current = true;
    const formData = new FormData(event.currentTarget);
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const intent = submitter?.value === "submit" ? "submit" : "draft";
    formData.set("intent", intent);
    setPendingIntent(intent);
    const save = async () => {
      const file = formData.get("resume");
      if (file instanceof File && file.size) {
        const extension = file.name.toLowerCase().endsWith(".pdf") ? "pdf" : file.name.toLowerCase().endsWith(".docx") ? "docx" : "";
        if (!extension || file.size > 10 * 1024 * 1024) {
          setState({ ok: false, error: "Choose a PDF or DOCX up to 10 MB." }); return;
        }
        const db = createClient();
        const user = db ? (await db.auth.getUser()).data.user : null;
        if (!db || !user) { setState({ ok: false, error: "Sign in to upload your resume." }); return; }
        const path = `${user.id}/${crypto.randomUUID()}.${extension}`;
        const contentType = extension === "pdf" ? "application/pdf" : "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
        const { error } = await db.storage.from("student-documents").upload(path, file, { contentType });
        if (error) { setState({ ok: false, error: "Couldn’t upload your resume. Please try again." }); return; }
        const registration = new FormData(); registration.set("path", path); registration.set("name", file.name);
        const result = await registerResumeDocument(registration);
        if (!result.ok) {
          await db.storage.from("student-documents").remove([path]);
          setState({ ok: false, error: result.error }); return;
        }
        formData.delete("resume"); formData.set("resumeDocumentId", result.data.id);
      }
      setState(await saveClubApplication(state, formData));
    };
    void save().catch(() => {
      setState({ ok: false, error: "We couldn’t save your application. Your answers are still here. Please try again." });
    }).finally(() => {
      submitting.current = false;
      setPendingIntent(null);
    });
  };
  return <main className="mx-auto max-w-3xl py-8">
    <div className="flex items-center gap-2 text-[14px]"><Link href="/applications" className="font-medium text-blue-700 hover:underline">Applicant Portal</Link><span aria-hidden="true" className="text-ink-4">/</span><Link href={`/clubs/${club.slug}`} className="font-medium text-ink-3 hover:text-ink">{club.name}</Link></div>
    <header className="mt-6 border-b border-rule pb-5"><p className="eyebrow">CLUB APPLICATION</p><h1 className="display-l mt-2 font-bold text-ink">{club.name}</h1></header>
    <ApplicationProgress {...progress} className="mt-6" />
    <form onSubmit={handleSubmit} encType="multipart/form-data" aria-busy={pending} className="mt-5 grid gap-5">
      <input type="hidden" name="clubId" value={club.id} /><input type="hidden" name="slug" value={club.slug} />
      <section className="rounded-md border border-rule bg-surface p-5"><h2 className="h3">Your profile</h2><p className="mt-2 text-[14px] leading-5 text-ink-3">Your name, email, year, and major from your Quad profile will be included with this application.</p></section>
      {tracks.length > 0 && <section className="rounded-md border border-rule bg-surface p-5"><h2 className="h3">Roles and tracks</h2><p className="mt-1 text-[14px] text-ink-3">Choose every role you want to apply for. Additional questions will appear for each selection.</p><div className="mt-3 grid gap-2">{tracks.map((track) => <label key={track.id} className="flex items-center gap-2"><input type="checkbox" name="trackId" value={track.id} checked={selectedTracks.includes(track.id)} onChange={(e) => setSelectedTracks((current) => e.target.checked ? [...current, track.id] : current.filter((id) => id !== track.id))} />{track.name}</label>)}</div></section>}
      <section className="grid gap-3">
        <div><p className="eyebrow">YOUR WRITING</p><h2 className="h2 mt-1">Essays and questions</h2></div>
        {visiblePrompts.map((prompt, index) => {
          const count = countWords(answers[prompt.id] ?? "");
          const overLimit = prompt.maxWords !== null && count > prompt.maxWords;
          return (
            <div key={prompt.id} className="grid gap-2 rounded-md border border-rule bg-surface p-5">
              <span className="font-semibold text-ink">{index + 1}. <span dangerouslySetInnerHTML={{ __html: prompt.prompt.replace(/<\/?(?!strong\b|b\b|em\b|i\b|u\b|br\b|p\b|ul\b|ol\b|li\b|a\b)[a-z][^>]*>/gi, "").replace(/<(strong|b|em|i|u|br|p|ul|ol|li)\b[^>]*>/gi, "<$1>").replace(/<a\b[^>]*href=["'](https?:\/\/[^"']+)["'][^>]*>/gi, (_tag, href: string) => `<a href="${href.replace(/&/g, "&amp;")}" target="_blank" rel="noopener noreferrer">`).replace(/<a\b(?![^>]*href=["']https?:\/\/)[^>]*>/gi, "").replace(/<\/(strong|b|em|i|u|p|ul|ol|li|a)\s*>/gi, "</$1>") }} />{prompt.required ? <span className="text-danger-700"> *</span> : null}</span>
              {prompt.instructions && <span className="text-[14px] text-ink-3">{prompt.instructions}</span>}
              {prompt.trackId && <span className="meta text-ink-3">{tracks.find((track) => track.id === prompt.trackId)?.name}</span>}
              {previousAnswers.length > 0 && <select aria-label={`Reuse a previous answer for question ${index + 1}`} defaultValue="" className="h-9 rounded-sm border border-rule px-2 text-[14px]" onChange={(event) => {
                const previous = previousAnswers.find((item) => item.id === event.target.value);
                if (previous) { setAnswers((current) => ({ ...current, [prompt.id]: previous.answer })); setAnswerVersions((current) => ({ ...current, [prompt.id]: (current[prompt.id] ?? 0) + 1 })); }
                event.target.value = "";
              }}><option value="">Use a previous answer…</option>{previousAnswers.map((item) => <option key={item.id} value={item.id}>{item.prompt.replace(/<[^>]*>/g, " ").slice(0, 90)}</option>)}</select>}
              <AnswerEditor key={`${prompt.id}-${answerVersions[prompt.id] ?? 0}`} index={index} initialValue={answers[prompt.id] ?? ""} onChange={(html) => setAnswers((current) => ({ ...current, [prompt.id]: html }))} />
              <input type="hidden" name={`answer:${prompt.id}`} value={answers[prompt.id] ?? ""} />
              <span className={overLimit ? "meta text-danger-700" : "meta text-ink-3"} aria-live="polite">
                {count}{prompt.maxWords !== null ? ` / ${prompt.maxWords}` : ""} words{overLimit ? " · Over the limit" : ""}
              </span>
            </div>
          );
        })}
      </section>
      <section className="grid gap-2 rounded-md border border-rule bg-surface p-5"><h2 className="h3">Resume</h2><p className="text-[14px] text-ink-3">Optional. Choose a saved version or upload a PDF or DOCX up to 10 MB. Uploaded files are saved to Documents.</p>
        {documents.length > 0 && <select name="resumeDocumentId" aria-label="Saved resume" defaultValue={resumeName ? "" : documents.find((doc) => doc.isDefault)?.id ?? ""} className="h-10 rounded-sm border border-rule px-3"><option value="">{resumeName ? `Keep ${resumeName}` : "No saved resume"}</option>{documents.map((doc) => <option key={doc.id} value={doc.id}>{doc.name}{doc.isDefault ? " (default)" : ""}</option>)}</select>}
        <input type="file" name="resume" accept="application/pdf,.pdf,.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" className="block w-full text-[14px] file:mr-3 file:rounded-sm file:border file:border-rule file:bg-surface file:px-3 file:py-2" />
        <Link href="/documents" className="text-[14px] font-medium text-blue-700 hover:underline">Manage saved resumes</Link>
        {resumeName && <p className="meta text-ink-3">Current file: {resumeName}</p>}
      </section>
      <section className="grid gap-2 rounded-md border border-rule bg-surface p-5"><h2 className="h3">Portfolio links</h2>{links.map((link, index) => <div key={index} className="flex gap-2"><input type="url" name="portfolioUrl" aria-label={`Portfolio link ${index + 1}`} value={link} onChange={(e) => setLinks((current) => current.map((v, i) => i === index ? e.target.value : v))} placeholder="https://" className="h-10 min-w-0 flex-1 rounded-sm border border-rule px-3" /><button type="button" onClick={() => setLinks((current) => current.length > 1 ? current.filter((_, i) => i !== index) : [""])}>Remove</button></div>)}{links.length < 5 && <button type="button" className="justify-self-start text-[14px] text-blue-700" onClick={() => setLinks((current) => [...current, ""])}>Add link</button>}</section>
      {!state.ok ? <p role="alert" className="rounded-sm bg-red-50 p-3 text-[14px] text-red-800">{state.error}</p> : null}
      {state.ok && state.data.saved ? <p role="status" className="rounded-sm bg-green-50 p-3 text-[14px] text-green-800">{state.data.status === "submitted" ? "Application submitted." : "Draft saved. You can return to it from your Applicant Portal."}</p> : null}
      <div className="flex flex-wrap items-start justify-end gap-3">
        <Button type="submit" name="intent" value="draft" formNoValidate variant="secondary" disabled={pending || submitted || overWordLimit} loading={pendingIntent === "draft"}>{pendingIntent === "draft" ? "Saving…" : "Save draft"}</Button>
        <HoldToConfirmButton tone="primary" disabled={pending || submitted || overWordLimit} loading={pendingIntent === "submit"} onConfirm={() => { submitButton.current?.click(); }}>
          {submitted ? "Submitted" : "Submit application"}
        </HoldToConfirmButton>
        <button ref={submitButton} type="submit" name="intent" value="submit" hidden />
      </div>
    </form>
  </main>;
}

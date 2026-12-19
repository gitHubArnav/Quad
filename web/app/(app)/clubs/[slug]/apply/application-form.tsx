"use client";
import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import type { ClubSummary } from "@/lib/types";
import { saveClubApplication } from "@/app/(app)/actions/applications";
import type { ActionResult } from "@/lib/types";
import { ApplicationProgress, countRequiredAnswers } from "@/components/applications/ApplicationProgress";
import { countWords } from "@/lib/application-progress";
import { Button } from "@/components/ui/Button";
import { HoldToConfirmButton } from "@/components/ui/HoldToConfirmButton";

type Prompt = { id: string; prompt: string; required: boolean; maxWords: number | null; instructions?: string | null; documentLabel?: string | null };
const initial: ActionResult<{ status: "draft" | "submitted"; saved: boolean }> = { ok: true, data: { status: "draft", saved: false } };

export function ApplicationForm({ club, prompts, initialAnswers, resumeName }: { club: ClubSummary; prompts: Prompt[]; initialAnswers: Record<string, string>; resumeName: string | null }) {
  const [state, setState] = useState(initial);
  const [answers, setAnswers] = useState(initialAnswers);
  const [pendingIntent, setPendingIntent] = useState<"draft" | "submit" | null>(null);
  const pending = pendingIntent !== null;
  const submitting = useRef(false);
  const submitButton = useRef<HTMLButtonElement>(null);
  const submitted = state.ok && state.data.saved && state.data.status === "submitted";
  const progress = countRequiredAnswers(prompts.filter((p) => !p.documentLabel), answers);
  const overWordLimit = prompts.some((prompt) => prompt.maxWords !== null && countWords(answers[prompt.id] ?? "") > prompt.maxWords);
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting.current || submitted || overWordLimit) return;
    submitting.current = true;
    const formData = new FormData(event.currentTarget);
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const intent = submitter?.value === "submit" ? "submit" : "draft";
    formData.set("intent", intent);
    setPendingIntent(intent);
    void saveClubApplication(state, formData).then(setState).catch(() => {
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
      <section className="grid gap-3">
        <div><p className="eyebrow">YOUR WRITING</p><h2 className="h2 mt-1">Essays and questions</h2></div>
        {prompts.map((prompt, index) => {
          if (prompt.documentLabel) return (
            <label key={prompt.id} className="grid gap-2 rounded-md border border-rule bg-surface p-5">
              <span className="font-semibold text-ink">{index + 1}. {prompt.documentLabel}{prompt.required ? " *" : ""}</span>
              <span className="text-[14px] text-ink-3" dangerouslySetInnerHTML={{ __html: prompt.prompt.replace(/<\/?(?!strong\b|b\b|em\b|i\b|u\b|br\b|p\b|ul\b|ol\b|li\b)[a-z][^>]*>/gi, "").replace(/<(strong|b|em|i|u|br|p|ul|ol|li)\b[^>]*>/gi, "<$1>").replace(/<\/(strong|b|em|i|u|p|ul|ol|li)\s*>/gi, "</$1>") }} />
              {prompt.instructions && <span className="text-[14px] text-ink-3">{prompt.instructions}</span>}
              <span className="text-[14px] text-ink-3">Upload a PDF, up to 10 MB.</span>
              <input type="file" name="resume" accept="application/pdf,.pdf" required={prompt.required && !resumeName} />
              {resumeName && <span className="meta">Current file: {resumeName}</span>}
            </label>
          );
          const count = countWords(answers[prompt.id] ?? "");
          const overLimit = prompt.maxWords !== null && count > prompt.maxWords;
          return (
            <label key={prompt.id} className="grid gap-2 rounded-md border border-rule bg-surface p-5">
              <span className="font-semibold text-ink">{index + 1}. <span dangerouslySetInnerHTML={{ __html: prompt.prompt.replace(/<\/?(?!strong\b|b\b|em\b|i\b|u\b|br\b|p\b|ul\b|ol\b|li\b)[a-z][^>]*>/gi, "").replace(/<(strong|b|em|i|u|br|p|ul|ol|li)\b[^>]*>/gi, "<$1>").replace(/<\/(strong|b|em|i|u|p|ul|ol|li)\s*>/gi, "</$1>") }} />{prompt.required ? <span className="text-danger-700"> *</span> : null}</span>
              {prompt.instructions && <span className="text-[14px] text-ink-3">{prompt.instructions}</span>}
              <textarea
                name={`answer:${prompt.id}`}
                value={answers[prompt.id] ?? ""}
                onChange={(event) => setAnswers((current) => ({ ...current, [prompt.id]: event.target.value }))}
                rows={5}
                required={prompt.required}
                aria-invalid={overLimit || undefined}
                placeholder="Write your response…"
                className="w-full resize-y rounded-sm border border-rule bg-surface p-3 text-[14px] leading-6 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
              />
              <span className={overLimit ? "meta text-danger-700" : "meta text-ink-3"} aria-live="polite">
                {count}{prompt.maxWords !== null ? ` / ${prompt.maxWords}` : ""} words{overLimit ? " · Over the limit" : ""}
              </span>
            </label>
          );
        })}
      </section>
      {!prompts.some((p) => p.documentLabel) && <section className="grid gap-2 rounded-md border border-rule bg-surface p-5"><h2 className="h3">Resume <span className="font-normal text-ink-3">(PDF)</span></h2><p className="text-[14px] text-ink-3">Optional. PDF only, up to 10 MB. Only this club’s authorized reviewers can download it.</p><input type="file" name="resume" accept="application/pdf,.pdf" className="block w-full text-[14px] file:mr-3 file:rounded-sm file:border file:border-rule file:bg-surface file:px-3 file:py-2" />{resumeName ? <p className="meta text-ink-3">Current file: {resumeName} (upload another PDF to replace)</p> : null}</section>}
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

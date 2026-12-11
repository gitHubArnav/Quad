"use client";
import { useActionState } from "react";
import Link from "next/link";
import type { ClubSummary } from "@/lib/types";
import { saveClubApplication } from "@/app/(app)/actions/applications";
import type { ActionResult } from "@/lib/types";
import { Button } from "@/components/ui/Button";

type Prompt = { id: string; prompt: string; required: boolean; maxWords: number | null };
const initial: ActionResult<{ status: "draft" | "submitted" }> = { ok: true, data: { status: "draft" } };

export function ApplicationForm({ club, prompts, initialAnswers, resumeName }: { club: ClubSummary; prompts: Prompt[]; initialAnswers: Record<string, string>; resumeName: string | null }) {
  const [state, action, pending] = useActionState(saveClubApplication, initial);
  return <main className="mx-auto max-w-3xl py-8">
    <Link href={`/clubs/${club.slug}`} className="text-[14px] font-medium text-blue-700 hover:underline">← {club.name}</Link>
    <header className="mt-6 border-b border-rule pb-5"><p className="eyebrow">CLUB APPLICATION</p><h1 className="h1 mt-2">Apply to {club.name}</h1><p className="mt-2 text-[15px] text-ink-3">Save a draft and come back later, or submit when you’re ready.</p></header>
    <form action={action} encType="multipart/form-data" className="mt-6 grid gap-5">
      <input type="hidden" name="clubId" value={club.id} /><input type="hidden" name="slug" value={club.slug} />
      <section className="rounded-md border border-rule bg-surface p-5"><h2 className="h3">Your profile</h2><p className="mt-2 text-[14px] leading-5 text-ink-3">Your name, email, year, and major from your Quad profile will be included with this application.</p></section>
      {prompts.map((prompt, index) => <label key={prompt.id} className="grid gap-2 rounded-md border border-rule bg-surface p-5"><span className="font-semibold text-ink">{index + 1}. {prompt.prompt}{prompt.required ? <span className="text-red-700"> *</span> : null}</span><textarea name={`answer:${prompt.id}`} defaultValue={initialAnswers[prompt.id] ?? ""} rows={5} maxLength={prompt.maxWords ? prompt.maxWords * 12 : undefined} required={prompt.required} placeholder="Write your response…" className="w-full resize-y rounded-sm border border-rule bg-white p-3 text-[14px] leading-6 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100" />{prompt.maxWords ? <span className="meta text-ink-3">Up to {prompt.maxWords} words</span> : null}</label>)}
      <section className="grid gap-2 rounded-md border border-rule bg-surface p-5"><h2 className="h3">Resume <span className="font-normal text-ink-3">(PDF)</span></h2><p className="text-[14px] text-ink-3">Optional. PDF only, up to 10 MB. Only this club’s authorized reviewers can download it.</p><input type="file" name="resume" accept="application/pdf,.pdf" className="block w-full text-[14px] file:mr-3 file:rounded-sm file:border file:border-rule file:bg-white file:px-3 file:py-2" />{resumeName ? <p className="meta text-ink-3">Current file: {resumeName} (upload another PDF to replace)</p> : null}</section>
      {!state.ok ? <p role="alert" className="rounded-sm bg-red-50 p-3 text-[14px] text-red-800">{state.error}</p> : null}
      {state.ok && state.data.status === "submitted" ? <p role="status" className="rounded-sm bg-green-50 p-3 text-[14px] text-green-800">Application submitted.</p> : null}
      <div className="flex flex-wrap justify-end gap-3"><Button type="submit" name="intent" value="draft" variant="secondary" disabled={pending}>{pending ? "Saving…" : "Save draft"}</Button><Button type="submit" name="intent" value="submit" variant="primary" disabled={pending}>{pending ? "Submitting…" : "Submit application"}</Button></div>
    </form>
  </main>;
}

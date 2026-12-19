"use client";
import { useActionState } from "react";
import { addClubApplicationPrompt } from "@/app/(app)/actions/applications";
import type { ActionResult } from "@/lib/types";
import { Button } from "@/components/ui/Button";

const initial: ActionResult<null> = { ok: true, data: null };

export function QuestionManager({ clubId, prompts }: { clubId: string; prompts: { id: string; prompt: string; required: boolean; maxWords: number | null }[] }) {
  const [state, action, pending] = useActionState(addClubApplicationPrompt, initial);
  return <div className="mt-6 grid gap-6"><section><h2 className="h3 mb-3">Questions applicants see</h2><ol className="grid gap-2">{prompts.map((p, i) => <li key={p.id} className="rounded-sm border border-rule bg-surface p-4"><p className="font-medium">{i + 1}. {p.prompt}</p><p className="meta mt-1 text-ink-3">{p.required ? "Required" : "Optional"}{p.maxWords ? ` · ${p.maxWords} word limit` : ""}</p></li>)}</ol></section><form action={action} className="grid gap-3 rounded-md border border-rule bg-surface p-5"><input type="hidden" name="clubId" value={clubId} /><h2 className="h3">Add a question</h2><label className="grid gap-1 text-[14px] font-medium">Question<textarea name="prompt" required minLength={8} maxLength={500} rows={3} className="rounded-sm border border-rule p-3 font-normal" placeholder="What would you contribute to our club?" /></label><label className="grid max-w-48 gap-1 text-[14px] font-medium">Word limit (optional)<input name="maxWords" type="number" min={1} max={2000} className="h-9 rounded-sm border border-rule px-3 font-normal" /></label><label className="flex items-center gap-2 text-[14px]"><input name="required" type="checkbox" defaultChecked /> Required</label>{!state.ok ? <p role="alert" className="text-[14px] text-red-800">{state.error}</p> : state.data === null && state !== initial ? <p role="status" className="text-[14px] text-green-800">Question added.</p> : null}<div><Button type="submit" variant="primary" disabled={pending}>{pending ? "Adding…" : "Add question"}</Button></div></form></div>;
}

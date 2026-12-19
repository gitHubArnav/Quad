"use client";
import { useActionState, useState } from "react";
import { addClubApplicationPrompt } from "@/app/(app)/actions/applications";
import type { ActionResult } from "@/lib/types";
import { Button } from "@/components/ui/Button";

type Prompt = { id: string; prompt: string; required: boolean; maxWords: number | null; instructions: string; documentLabel: string };
const initial: ActionResult<null> = { ok: true, data: null };

function QuestionForm({ clubId, question, onClose }: { clubId: string; question?: Prompt; onClose?: () => void }) {
  const [state, action, pending] = useActionState(addClubApplicationPrompt, initial);
  return (
    <form action={action} className="grid gap-3 rounded-md border border-rule bg-surface p-5">
      <input type="hidden" name="clubId" value={clubId} />
      {question && <input type="hidden" name="promptId" value={question.id} />}
      <h2 className="h3">{question ? "Edit question" : "Add a question"}</h2>
      <label className="grid gap-1 text-[14px] font-medium">Question
        <textarea name="prompt" defaultValue={question?.prompt} required minLength={8} maxLength={500} rows={3} className="rounded-sm border border-rule p-3 font-normal" placeholder="What would you contribute to our club?" />
      </label>
      <label className="grid gap-1 text-[14px] font-medium"><span className="italic">Optional instructions</span>
        <textarea name="instructions" defaultValue={question?.instructions} maxLength={2000} rows={2} className="rounded-sm border border-rule p-3 font-normal" placeholder="For example, describe one specific experience and what you learned from it." />
      </label>
      <label className="grid gap-1 text-[14px] font-medium">Requested document (optional)
        <input name="documentLabel" defaultValue={question?.documentLabel ?? ""} maxLength={100} className="h-9 rounded-sm border border-rule px-3 font-normal" placeholder="For example, Resume" />
        <span className="text-[12px] font-normal text-ink-3">Leave blank for an essay question. One PDF can be requested per application.</span>
      </label>
      <label className="grid max-w-48 gap-1 text-[14px] font-medium">Word limit (optional)
        <input name="maxWords" defaultValue={question?.maxWords ?? ""} type="number" min={1} max={2000} className="h-9 rounded-sm border border-rule px-3 font-normal" />
      </label>
      <label className="flex items-center gap-2 text-[14px]"><input name="required" type="checkbox" defaultChecked={question?.required ?? true} /> Required</label>
      {!state.ok && <p role="alert" className="text-red-800">{state.error}</p>}
      {state.ok && state !== initial && <p role="status" className="text-green-800">Question saved.</p>}
      <div className="flex gap-2">
        <Button type="submit" variant="primary" disabled={pending}>{pending ? "Saving…" : question ? "Save changes" : "Add question"}</Button>
        {onClose && <Button type="button" variant="secondary" onClick={onClose}>Done</Button>}
      </div>
    </form>
  );
}

export function QuestionManager({ clubId, prompts }: { clubId: string; prompts: Prompt[] }) {
  const [editing, setEditing] = useState<string | null>(null);
  return (
    <div className="mt-6 grid gap-6">
      <section>
        <h2 className="h3 mb-3">Questions applicants see</h2>
        {prompts.length === 0 && <p className="text-ink-3">No questions added yet.</p>}
        <ol className="grid gap-3">
          {prompts.map((p, i) => <li key={p.id}>
            <div className="rounded-sm border border-rule bg-surface p-4">
              <p className="font-medium">{i + 1}. {p.prompt}</p>
              {p.documentLabel && <p className="meta text-ink-3">Document: {p.documentLabel}</p>}
              {p.instructions && <p className="mt-1 text-[14px] text-ink-2">{p.instructions}</p>}
              <p className="meta mt-1 text-ink-3">{p.required ? "Required" : "Optional"}{p.maxWords ? ` · ${p.maxWords} word limit` : ""}</p>
              <Button variant="secondary" className="mt-3" onClick={() => setEditing(editing === p.id ? null : p.id)}>{editing === p.id ? "Close editor" : "Edit question"}</Button>
            </div>
            {editing === p.id && <div className="mt-2"><QuestionForm key={p.id} clubId={clubId} question={p} onClose={() => setEditing(null)} /></div>}
          </li>)}
        </ol>
      </section>
      <QuestionForm clubId={clubId} />
    </div>
  );
}

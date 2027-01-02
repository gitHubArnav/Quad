"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import { addClubApplicationPrompt } from "@/app/(app)/actions/applications";
import type { ActionResult } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { Redo2, Undo2 } from "lucide-react";
import { ActionPanel } from "@/components/applications/ActionPanel";
import { saveRecruitmentTrack } from "@/app/(app)/actions/recruitment";
import { DeleteRecruitmentTrackButton } from "@/components/club/DeleteRecruitmentTrackButton";

type Prompt = { id: string; prompt: string; required: boolean; maxWords: number | null; instructions: string; trackId: string | null };
type Track = { id: string; name: string; published: boolean };
const initial: ActionResult<null> = { ok: true, data: null };

function formatPrompt(value: string) {
  return value.replace(/<\/?(?!strong\b|b\b|em\b|i\b|u\b|br\b|p\b|ul\b|ol\b|li\b|a\b)[a-z][^>]*>/gi, "").replace(/<a\b(?![^>]*href=["']https?:\/\/)[^>]*>/gi, "");
}

function execEditorCommand(command: string, value?: string) {
  return Reflect.apply(document.execCommand, document, [command, false, value]) as boolean;
}

function PromptEditor({ value }: { value?: string }) {
  const editor = useRef<HTMLDivElement>(null);
  const savedRange = useRef<Range | null>(null);
  const [html, setHtml] = useState(value ?? "");
  const [active, setActive] = useState<string[]>([]);
  const sync = () => setHtml(editor.current?.innerHTML ?? "");
  const saveSelection = () => { const selection = window.getSelection(); if (selection?.rangeCount && editor.current?.contains(selection.anchorNode)) savedRange.current = selection.getRangeAt(0).cloneRange(); };
  const refreshActive = () => {
    const selection = window.getSelection();
    const node = selection?.anchorNode;
    if (!node || !editor.current?.contains(node) || (selection?.isCollapsed && node === editor.current)) { setActive([]); return; }
    setActive(["bold", "italic", "underline"].filter((cmd) => document.queryCommandState(cmd)));
  };
  const run = (cmd: string, arg?: string) => {
    const node = editor.current;
    if (!node) return;
    node.focus();
    const selection = window.getSelection();
    if (savedRange.current && node.contains(savedRange.current.startContainer)) {
      selection?.removeAllRanges();
      selection?.addRange(savedRange.current);
    }
    execEditorCommand(cmd, arg);
    sync(); refreshActive(); saveSelection();
  };
  return <div className="overflow-hidden rounded-sm border border-rule-strong bg-white">
    <div role="toolbar" aria-label="Prompt formatting" className="flex flex-wrap gap-1 border-b border-rule bg-surface-sunken p-2">
      {[["bold","Bold","B","⌘/Ctrl+B"],["italic","Italic","I","⌘/Ctrl+I"],["underline","Underline","U","⌘/Ctrl+U"]] .map(([cmd,label,text,hint]) => <button key={cmd} type="button" title={`${label}${hint ? ` · ${hint}` : ""}`} aria-label={`${label}${hint ? ` (${hint})` : ""}`} aria-pressed={active.includes(cmd)} onMouseDown={(e) => e.preventDefault()} onClick={() => run(cmd)} className={`min-w-9 rounded-sm border border-rule px-2 py-1 text-sm ${active.includes(cmd) ? "bg-slate-200 font-bold" : "hover:bg-white"}`}>{text}</button>)}
      <span className="mx-1 w-px bg-rule" />
      <button type="button" title="Undo" aria-label="Undo" onMouseDown={(e) => e.preventDefault()} onClick={() => run("undo")} className="grid size-9 place-items-center rounded-sm border border-rule hover:bg-white"><Undo2 size={19} strokeWidth={2} /></button>
      <button type="button" title="Redo" aria-label="Redo" onMouseDown={(e) => e.preventDefault()} onClick={() => run("redo")} className="grid size-9 place-items-center rounded-sm border border-rule hover:bg-white"><Redo2 size={19} strokeWidth={2} /></button>
    </div>
    <div ref={editor} contentEditable role="textbox" aria-multiline="true" aria-label="Question prompt" suppressContentEditableWarning onInput={() => { sync(); saveSelection(); refreshActive(); }} onKeyUp={() => { refreshActive(); saveSelection(); }} onMouseUp={() => { refreshActive(); saveSelection(); }} onClick={(e) => { if (e.target === editor.current) { for (const cmd of ["bold", "italic", "underline"]) execEditorCommand(cmd, "false"); setActive([]); } }} onPaste={(e) => { e.preventDefault(); const text=e.clipboardData.getData("text/plain"); execEditorCommand("insertText", text); sync(); }} dangerouslySetInnerHTML={{ __html: formatPrompt(value ?? "") }} className="min-h-24 p-3 outline-none" data-placeholder="What would you contribute to our club?" />
    <input type="hidden" name="prompt" value={html} />
  </div>;
}

function QuestionForm({ clubId, tracks, question, onClose }: { clubId: string; tracks: Track[]; question?: Prompt; onClose?: () => void }) {
  const [state, action, pending] = useActionState(addClubApplicationPrompt, initial);
  const form = useRef<HTMLFormElement>(null);
  const saved = useRef(false);
  useEffect(() => { if (state.ok && state !== initial && !saved.current) { saved.current = true; if (question) onClose?.(); else form.current?.reset(); } }, [state, question, onClose]);
  return (
    <form ref={form} action={action} className="grid gap-3 rounded-md border border-rule bg-surface p-5">
      <input type="hidden" name="clubId" value={clubId} />
      {question && <input type="hidden" name="promptId" value={question.id} />}
      <h2 className="h3">{question ? "Edit question" : "Add a question"}</h2>
      <label className="grid gap-1 text-[14px] font-medium">Question applies to<select name="trackId" defaultValue={question?.trackId ?? ""} className="h-10 rounded-sm border border-rule px-3"><option value="">All tracks</option>{tracks.map((track) => <option key={track.id} value={track.id}>{track.name}</option>)}</select></label>
      <div className="grid gap-1 text-[14px] font-medium"><span>Question</span>
        <PromptEditor value={question?.prompt} />
      </div>
      <label className="grid gap-1 text-[14px] font-medium"><span className="italic">Optional instructions</span>
        <textarea name="instructions" defaultValue={question?.instructions} maxLength={2000} rows={2} className="rounded-sm border border-rule p-3 font-normal" placeholder="For example, describe one specific experience and what you learned from it." />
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

export function QuestionManager({ clubId, prompts, tracks }: { clubId: string; prompts: Prompt[]; tracks: Track[] }) {
  const [editing, setEditing] = useState<string | null>(null);
  return (
    <div className="mt-6 grid gap-6">
      <section className="grid gap-3"><h2 className="h3">Roles and tracks</h2><p className="text-[14px] text-ink-3">Publish roles to let applicants select multiple tracks.</p>
        {[...tracks, { id: "", name: "", published: false }].map((track) => <div key={track.id || "new"} className="rounded-md border border-rule bg-surface p-4"><div className={track.id ? "flex flex-wrap items-end gap-3" : ""}><ActionPanel action={saveRecruitmentTrack} submitLabel={track.id ? "Save track" : "Add track"}>
          <input type="hidden" name="clubId" value={clubId} /><input type="hidden" name="id" value={track.id} />
          <label className="grid gap-1 text-[14px]">Track name<input name="name" required maxLength={80} defaultValue={track.name} placeholder="e.g. Research" className="h-10 rounded-sm border border-rule px-3" /></label>
          <label className="flex items-center gap-2 text-[14px]"><input type="checkbox" name="published" defaultChecked={track.published} />Published</label>
        </ActionPanel>{track.id && <DeleteRecruitmentTrackButton clubId={clubId} trackId={track.id} trackName={track.name} />}</div></div>)}
      </section>
      <section>
        <h2 className="h3 mb-3">Questions applicants see</h2>
        {prompts.length === 0 && <p className="text-ink-3">No questions added yet.</p>}
        <ol className="grid gap-3">
          {prompts.map((p, i) => <li key={p.id}>
            <div className="rounded-sm border border-rule bg-surface p-4">
              <p className="font-medium">{i + 1}. {p.prompt}</p>
              {p.instructions && <p className="mt-1 text-[14px] text-ink-2">{p.instructions}</p>}
              <p className="meta mt-1 text-ink-3">{p.required ? "Required" : "Optional"}{p.maxWords ? ` · ${p.maxWords} word limit` : ""}</p>
              <p className="meta text-ink-3">{tracks.find((track) => track.id === p.trackId)?.name ?? "All tracks"}</p>
              <Button variant="secondary" className="mt-3" onClick={() => setEditing(editing === p.id ? null : p.id)}>{editing === p.id ? "Close editor" : "Edit question"}</Button>
            </div>
            {editing === p.id && <div className="mt-2"><QuestionForm key={p.id} clubId={clubId} tracks={tracks} question={p} onClose={() => setEditing(null)} /></div>}
          </li>)}
        </ol>
      </section>
      <QuestionForm clubId={clubId} tracks={tracks} />
    </div>
  );
}

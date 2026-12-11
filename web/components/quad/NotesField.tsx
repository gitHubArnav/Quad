"use client";
import { Check } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Textarea } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";
import { updateNotes } from "@/app/(app)/actions/tracker";

/** Tracker-entry notes with 800ms debounced autosave and a "Saved" indicator. */
export function NotesField({ entryId, initial, clubName, label = "Your notes" }: { entryId: string; initial: string; clubName: string; label?: string }) {
  const toast = useToast();
  const [value, setValue] = useState(initial);
  const [state, setState] = useState<"idle" | "saving" | "saved">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const last = useRef(initial);

  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  const onChange = (v: string) => {
    setValue(v);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      if (v === last.current) return;
      setState("saving");
      const res = await updateNotes({ entryId, notes: v });
      if (res.ok) {
        last.current = v;
        setState("saved");
      } else {
        setState("idle");
        toast({ message: `Couldn't save notes for ${clubName}. Try again.`, tone: "error" });
      }
    }, 800);
  };

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <label htmlFor={`notes-${entryId}`} className="label text-ink-2">
          {label}
        </label>
        <span className="meta flex items-center gap-1 text-ink-3" aria-live="polite">
          {state === "saving" && "Saving"}
          {state === "saved" && (
            <>
              <Check size={12} strokeWidth={2} aria-hidden="true" /> Saved
            </>
          )}
        </span>
      </div>
      <Textarea id={`notes-${entryId}`} value={value} onChange={(e) => onChange(e.target.value)} maxLength={10000} />
    </div>
  );
}

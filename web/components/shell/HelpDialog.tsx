"use client";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Field, Select, Textarea } from "@/components/ui/Field";
import { Kbd } from "@/components/ui/Bits";
import { useToast } from "@/components/ui/Toast";
import { submitFeedback } from "@/app/(app)/actions/suggestions";

const SHORTCUTS: [string[], string][] = [
  [["⌘K", "/"], "Command palette"],
  [["g", "f"], "For You"],
  [["g", "e"], "Explore"],
  [["g", "s"], "Saved"],
  [["g", "t"], "Tracker"],
  [["g", "c"], "Calendar"],
  [["s"], "Save or unsave the focused club"],
  [["t"], "Track the focused club"],
  [["Esc"], "Close the top-most overlay"],
  [["←", "→"], "Previous or next range on Calendar"],
];

/** Help & feedback (Part 8.15). */
export function HelpDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useToast();
  const router = useRouter();
  const [type, setType] = useState<"bug" | "idea" | "question">("bug");
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const send = async () => {
    if (!message.trim()) {
      setError("Add a message.");
      return;
    }
    setSending(true);
    const res = await submitFeedback({ type, message, page: window.location.pathname });
    setSending(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setMessage("");
    setError(null);
    onClose();
    toast({ message: "Sent. Thank you." });
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Help & feedback"
      wide
      dirty={message.trim().length > 0}
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={send} loading={sending}>
            Send
          </Button>
        </>
      }
    >
      <div className="ledger">
        <Link href="/privacy#how-it-works" onClick={onClose} className="flex h-11 items-center justify-between px-4 text-[14px] font-medium text-ink hover:bg-surface-hover">
          How Quad works
          <ArrowRight size={16} strokeWidth={1.75} className="text-ink-3" aria-hidden="true" />
        </Link>
        <button
          type="button"
          onClick={() => {
            onClose();
            router.push("/explore");
            toast({ message: "Open the club, then use Suggest details." });
          }}
          className="flex h-11 w-full items-center justify-between px-4 text-left text-[14px] font-medium text-ink hover:bg-surface-hover"
        >
          Report a club data issue
          <ArrowRight size={16} strokeWidth={1.75} className="text-ink-3" aria-hidden="true" />
        </button>
      </div>

      <div className="mt-6 grid gap-4">
        <Field label="Type">
          {({ id }) => (
            <Select id={id} value={type} onChange={(e) => setType(e.target.value as typeof type)}>
              <option value="bug">Bug</option>
              <option value="idea">Idea</option>
              <option value="question">Question</option>
            </Select>
          )}
        </Field>
        <Field label="Message" error={error}>
          {({ id, describedBy }) => (
            <Textarea id={id} aria-describedby={describedBy} value={message} maxLength={2000} invalid={Boolean(error)} onChange={(e) => setMessage(e.target.value)} />
          )}
        </Field>
      </div>

      <h3 className="eyebrow mt-6 text-ink-3">Keyboard shortcuts</h3>
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[14px] text-ink-2">
        {SHORTCUTS.map(([keys, label]) => (
          <div key={label} className="contents">
            <dt className="flex gap-1">
              {keys.map((k) => (
                <Kbd key={k}>{k}</Kbd>
              ))}
            </dt>
            <dd>{label}</dd>
          </div>
        ))}
      </dl>
    </Dialog>
  );
}

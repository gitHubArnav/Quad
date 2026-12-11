"use client";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";
import { submitSuggestion } from "@/app/(app)/actions/suggestions";
import { suggestionFields } from "@/lib/validation";

/** "Suggest details" (Part 8.14). Server rate limit: 10 per user per day. */
export function SuggestDialog({ open, onClose, clubId }: { open: boolean; onClose: () => void; clubId: string }) {
  const toast = useToast();
  const [field, setField] = useState<(typeof suggestionFields)[number]>("Recruitment dates");
  const [details, setDetails] = useState("");
  const [source, setSource] = useState("");
  const [error, setError] = useState<{ details?: string; source?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);

  const send = async () => {
    const errs: typeof error = {};
    if (!details.trim()) errs.details = "Add the details.";
    if (source && !/^https?:\/\/\S+\.\S+/.test(source)) errs.source = "Enter a valid link.";
    setError(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    const res = await submitSuggestion({ clubId, field, details, sourceUrl: source });
    setBusy(false);
    if (!res.ok) {
      setError({ form: res.error });
      return;
    }
    setDetails("");
    setSource("");
    onClose();
    toast({ message: "Thanks. We'll review it." });
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Suggest details"
      wide
      dirty={Boolean(details.trim())}
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={send} loading={busy}>
            Send
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        <Field label="What's missing or wrong?">
          {({ id }) => (
            <Select id={id} value={field} onChange={(e) => setField(e.target.value as typeof field)}>
              {suggestionFields.map((f) => (
                <option key={f}>{f}</option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Details" error={error.details} hint={<span>{details.length}/1000</span>}>
          {({ id, describedBy }) => (
            <Textarea
              id={id}
              aria-describedby={describedBy}
              value={details}
              maxLength={1000}
              invalid={Boolean(error.details)}
              onChange={(e) => setDetails(e.target.value)}
              onBlur={() => !details.trim() && setError((x) => ({ ...x, details: "Add the details." }))}
            />
          )}
        </Field>
        <Field label="Link to source (optional)" error={error.source}>
          {({ id, describedBy }) => (
            <Input id={id} type="url" inputMode="url" aria-describedby={describedBy} invalid={Boolean(error.source)} value={source} onChange={(e) => setSource(e.target.value)} placeholder="https://" />
          )}
        </Field>
        {error.form && (
          <p role="alert" className="text-[14px] text-danger-700">
            {error.form}
          </p>
        )}
      </div>
    </Dialog>
  );
}

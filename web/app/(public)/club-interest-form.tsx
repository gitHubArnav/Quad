"use client";

import { useRef, useState } from "react";

type FormResponse = { ok: boolean; error?: string };

const control = "h-11 w-full rounded-sm border border-rule-strong bg-surface px-3 text-[14px] text-ink focus-visible:outline-2 focus-visible:outline-blue-600 focus-visible:outline-offset-2";

export function ClubInterestForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSending(true);
    setMessage(null);
    const form = new FormData(event.currentTarget);
    const payload = Object.fromEntries(form.entries());
    try {
      const response = await fetch("/api/club-interest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json() as FormResponse;
      if (!response.ok || !result.ok) throw new Error(result.error || "Please try again in a moment.");
      formRef.current?.reset();
      setMessage({ text: "Thanks. Your club’s request has been sent to the Quad team.", error: false });
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : "We couldn’t send your request. Please try again.", error: true });
    } finally {
      setSending(false);
    }
  }

  return (
    <form ref={formRef} onSubmit={submit} className="grid gap-4 rounded-md border border-rule bg-surface p-5 shadow-pop md:grid-cols-2 md:p-6">
      <label className="grid gap-1.5 text-[13px] font-medium text-ink-2">
        Club name <span className="sr-only">(required)</span>
        <input className={control} name="clubName" autoComplete="organization" maxLength={120} required />
      </label>
      <label className="grid gap-1.5 text-[13px] font-medium text-ink-2">
        Officer name <span className="sr-only">(required)</span>
        <input className={control} name="officerName" autoComplete="name" maxLength={100} required />
      </label>
      <label className="grid gap-1.5 text-[13px] font-medium text-ink-2">
        Officer email <span className="sr-only">(required)</span>
        <input className={control} name="officerEmail" type="email" autoComplete="email" maxLength={254} required />
      </label>
      <label className="grid gap-1.5 text-[13px] font-medium text-ink-2">
        Club website or Instagram <span className="font-normal text-ink-3">Optional</span>
        <input className={control} name="clubLink" type="url" placeholder="https://…" maxLength={500} />
      </label>
      <label className="grid gap-1.5 text-[13px] font-medium text-ink-2 md:col-span-2">
        What are you interested in?
        <select className={control} name="interest" defaultValue="not_sure">
          <option value="information">Club information listing</option>
          <option value="applications">Application Portal</option>
          <option value="both">Both</option>
          <option value="not_sure">Not sure yet</option>
        </select>
      </label>
      <label className="grid gap-1.5 text-[13px] font-medium text-ink-2 md:col-span-2">
        Anything else we should know? <span className="font-normal text-ink-3">Optional</span>
        <textarea className={`${control} h-auto min-h-24 resize-y py-2.5`} name="details" maxLength={1500} />
      </label>
      <label aria-hidden="true" className="absolute -left-[10000px] top-auto h-px w-px overflow-hidden">
        Company website<input tabIndex={-1} autoComplete="off" name="company" />
      </label>
      <div className="flex flex-wrap items-center gap-3 md:col-span-2">
        <button type="submit" disabled={sending} className="landing-pill landing-pill-primary disabled:cursor-wait disabled:opacity-60">
          {sending ? "Sending…" : "Send club request"}
        </button>
        {message && <p role="status" className={`text-[13px] ${message.error ? "text-danger-700" : "text-ink-3"}`}>{message.text}</p>}
      </div>
    </form>
  );
}

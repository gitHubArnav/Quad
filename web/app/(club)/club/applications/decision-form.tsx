"use client";

import { useState, type FormEvent } from "react";
import { setClubApplicationDecision } from "@/app/(app)/actions/applications";
import { useToast } from "@/components/ui/Toast";
import type { ActionResult } from "@/lib/types";

const initial: ActionResult<{ saved: boolean; reviewStatus: string; changed: boolean; emailSent: boolean; emailFailed: boolean }> = { ok: true, data: { saved: false, reviewStatus: "", changed: false, emailSent: false, emailFailed: false } };
const decisions = [
  ["applied", "Application received"],
  ["coffee_chat", "Invite to coffee chat"],
  ["interview", "Invite to interview"],
  ["accepted", "Accept"],
  ["waitlisted", "Waitlist"],
  ["rejected", "Decline"],
] as const;

export function ApplicationDecisionForm({ applicationId, applicantName, initialValue }: { applicationId: string; applicantName: string; initialValue: string }) {
  const [pending, setPending] = useState(false);
  const [selectedDecision, setSelectedDecision] = useState(initialValue);
  const toast = useToast();

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    const formData = new FormData(event.currentTarget);
    const select = event.currentTarget.elements.namedItem("reviewStatus");
    const submittedDecision = select instanceof HTMLSelectElement ? select.value : selectedDecision;
    formData.set("reviewStatus", submittedDecision);
    setPending(true);
    try {
      const result = await setClubApplicationDecision(initial, formData);
      if (!result.ok) {
        toast({ message: result.error, tone: "error" });
        return;
      }
      setSelectedDecision(result.data.reviewStatus);
      const label = decisions.find(([value]) => value === result.data.reviewStatus)?.[1] ?? "selected stage";
      const message = !result.data.changed
        ? "This application already has that stage."
        : result.data.emailFailed
          ? `Stage updated to ${label.toLowerCase()}, but the notification email could not be delivered.`
          : `Stage updated to ${label.toLowerCase()}. The applicant has been emailed.`;
      toast({ message, tone: result.data.emailFailed ? "error" : result.data.changed ? "success" : "info" });
    } catch {
      toast({ message: "Couldn't update this application. Try again.", tone: "error" });
    } finally {
      setPending(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="applicationId" value={applicationId} />
      <label className="sr-only" htmlFor={`decision-${applicationId}`}>Decision for {applicantName}</label>
      <select id={`decision-${applicationId}`} name="reviewStatus" value={selectedDecision} onChange={(event) => setSelectedDecision(event.target.value)} className="h-9 rounded-sm border border-rule-strong bg-surface px-2 text-[13px]">
        {decisions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
      <button type="submit" disabled={pending} className="h-9 rounded-sm bg-blue-700 px-3 text-[13px] font-semibold text-white hover:bg-blue-800 disabled:opacity-60">{pending ? "Updating…" : "Update stage"}</button>
    </form>
  );
}

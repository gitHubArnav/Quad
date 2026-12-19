"use client";

import { useActionState, useEffect, useState } from "react";
import { setClubApplicationDecision } from "@/app/(app)/actions/applications";
import { useToast } from "@/components/ui/Toast";
import type { ActionResult } from "@/lib/types";

const initial: ActionResult<{ saved: boolean; reviewStatus: string; changed: boolean; emailSent: boolean }> = { ok: true, data: { saved: false, reviewStatus: "", changed: false, emailSent: false } };
const decisions = [
  ["applied", "Application received"],
  ["coffee_chat", "Invite to coffee chat"],
  ["interview", "Invite to interview"],
  ["accepted", "Accept"],
  ["waitlisted", "Waitlist"],
  ["rejected", "Decline"],
] as const;

export function ApplicationDecisionForm({ applicationId, applicantName, initialValue }: { applicationId: string; applicantName: string; initialValue: string }) {
  const [state, action, pending] = useActionState(setClubApplicationDecision, initial);
  const [selectedDecision, setSelectedDecision] = useState(initialValue);
  const toast = useToast();

  useEffect(() => {
    if (!state.ok) {
      toast({ message: state.error, tone: "error" });
    } else if (state.data.saved) {
      setSelectedDecision(state.data.reviewStatus);
      const label = decisions.find(([value]) => value === state.data.reviewStatus)?.[1] ?? "selected stage";
      const message = !state.data.changed
        ? "This application already has that stage."
        : state.data.emailSent
          ? `Stage updated to ${label.toLowerCase()}. The applicant was notified by email.`
          : `Stage updated to ${label.toLowerCase()}, but the applicant email could not be sent.`;
      toast({ message, tone: state.data.changed ? "success" : "info" });
    }
  }, [state, toast]);

  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="applicationId" value={applicationId} />
      <label className="sr-only" htmlFor={`decision-${applicationId}`}>Decision for {applicantName}</label>
      <select id={`decision-${applicationId}`} name="reviewStatus" value={selectedDecision} onChange={(event) => setSelectedDecision(event.target.value)} className="h-9 rounded-sm border border-rule-strong bg-surface px-2 text-[13px]">
        {decisions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
      <button type="submit" disabled={pending} className="h-9 rounded-sm bg-blue-700 px-3 text-[13px] font-semibold text-white hover:bg-blue-800 disabled:opacity-60">{pending ? "Updating…" : "Update stage"}</button>
    </form>
  );
}

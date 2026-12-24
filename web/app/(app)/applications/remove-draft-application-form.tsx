"use client";

import { useActionState } from "react";
import { deleteDraftClubApplication } from "@/app/(app)/actions/applications";

const initialState = { ok: true as const, data: { deleted: false } };

export function RemoveDraftApplicationForm({ applicationId, clubName }: { applicationId: string; clubName: string }) {
  const [state, action, pending] = useActionState(deleteDraftClubApplication, initialState);

  return (
    <form
      action={action}
      className="flex flex-col items-end gap-1"
      onSubmit={(event) => {
        if (!window.confirm(`Remove your ${clubName} draft? Its saved answers and resume will be deleted.`)) event.preventDefault();
      }}
    >
      <input type="hidden" name="applicationId" value={applicationId} />
      <button type="submit" disabled={pending} className="text-[14px] font-medium text-danger-700 hover:underline disabled:cursor-wait disabled:opacity-60">
        {pending ? "Removing…" : "Remove draft"}
      </button>
      {!state.ok && <p role="alert" className="max-w-[260px] text-right text-[12px] leading-4 text-danger-700">{state.error}</p>}
    </form>
  );
}

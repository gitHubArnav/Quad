"use client";

import { useActionState } from "react";
import { withdrawClubApplication } from "@/app/(app)/actions/applications";

const initialState = { ok: true as const, data: { withdrawn: false } };

export function WithdrawApplicationForm({ applicationId }: { applicationId: string }) {
  const [state, action, pending] = useActionState(withdrawClubApplication, initialState);

  return (
    <form action={action} className="flex flex-col items-end gap-1">
      <input type="hidden" name="applicationId" value={applicationId} />
      <button type="submit" disabled={pending} className="text-[14px] font-medium text-danger-700 hover:underline disabled:cursor-wait disabled:opacity-60">
        {pending ? "Withdrawing…" : "Withdraw application"}
      </button>
      {!state.ok && <p role="alert" className="max-w-[260px] text-right text-[12px] leading-4 text-danger-700">{state.error}</p>}
    </form>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { setApplicationsOpenOverride } from "@/app/(app)/actions/recruitment";

export function ApplicationWindowControl({ clubId, isOpen, override }: { clubId: string; isOpen: boolean; override: boolean | null }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const nextValue = isOpen ? "false" : "true";
  const updateAvailability = (value: string, success: string) => {
    const form = new FormData();
    form.set("clubId", clubId);
    form.set("applicationsOpenOverride", value);
    startTransition(async () => {
      try {
        const result = await setApplicationsOpenOverride(form);
        if (!result.ok) {
          setMessage({ ok: false, text: result.error });
          return;
        }
        setMessage({ ok: true, text: success });
        router.refresh();
      } catch {
        setMessage({ ok: false, text: "Couldn’t update application availability. Refresh and try again." });
      }
    });
  };
  return <div className="mt-5 flex flex-col gap-3 rounded-sm border border-rule bg-surface-sunken p-3 sm:flex-row sm:items-start sm:justify-between">
    <div>
      <p className="flex items-center gap-2 text-[13px] font-semibold text-ink">Applications are {isOpen ? "open" : "closed"}{isOpen && <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800"><span className="size-1.5 rounded-full bg-emerald-600" aria-hidden="true" />Live</span>}</p>
      <p className="meta mt-0.5 text-ink-3">{override === null ? "Following the dates listed for this club." : "Manually set by a club officer."}</p>
    </div>
    <div className="flex min-w-0 flex-col gap-2 sm:items-end">
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={pending} onClick={() => updateAvailability(nextValue, nextValue === "true" ? "Applications are now open." : "Applications are now closed.")} className="h-10 rounded-sm bg-blue-700 px-4 text-[14px] font-semibold text-white hover:bg-blue-600 disabled:opacity-60">{pending ? "Saving…" : nextValue === "true" ? "Open applications" : "Close applications"}</button>
        {override !== null && <button type="button" disabled={pending} onClick={() => updateAvailability("schedule", "Application dates are back on schedule.")} className="h-10 rounded-sm border border-rule-strong bg-surface px-4 text-[14px] font-medium text-ink hover:bg-hover-tint disabled:opacity-60">Use schedule</button>}
      </div>
      {message && <p role={message.ok ? "status" : "alert"} className={`text-[13px] ${message.ok ? "text-green-800" : "text-red-700"}`}>{message.text}</p>}
    </div>
  </div>;
}

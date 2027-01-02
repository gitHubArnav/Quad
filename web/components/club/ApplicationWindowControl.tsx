"use client";

import { ActionPanel } from "@/components/applications/ActionPanel";
import { setApplicationsOpenOverride } from "@/app/(app)/actions/recruitment";

export function ApplicationWindowControl({ clubId, isOpen, override }: { clubId: string; isOpen: boolean; override: boolean | null }) {
  const nextValue = isOpen ? "false" : "true";
  return <div className="mt-5 flex flex-col gap-3 rounded-sm border border-rule bg-surface-sunken p-3 sm:flex-row sm:items-start sm:justify-between">
    <div>
      <p className="flex items-center gap-2 text-[13px] font-semibold text-ink">Applications are {isOpen ? "open" : "closed"}{isOpen && <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800"><span className="size-1.5 rounded-full bg-emerald-600" aria-hidden="true" />Live</span>}</p>
      <p className="meta mt-0.5 text-ink-3">{override === null ? "Following the dates listed for this club." : "Manually set by a club officer."}</p>
    </div>
    <div className="flex flex-wrap items-start gap-2">
      <ActionPanel action={setApplicationsOpenOverride} success={nextValue === "true" ? "Applications are now open." : "Applications are now closed."} submitLabel={nextValue === "true" ? "Open applications" : "Close applications"}>
        <input type="hidden" name="clubId" value={clubId} />
        <input type="hidden" name="applicationsOpenOverride" value={nextValue} />
      </ActionPanel>
      {override !== null && <ActionPanel action={setApplicationsOpenOverride} success="Application dates are back on schedule." submitLabel="Use schedule">
        <input type="hidden" name="clubId" value={clubId} />
        <input type="hidden" name="applicationsOpenOverride" value="schedule" />
      </ActionPanel>}
    </div>
  </div>;
}

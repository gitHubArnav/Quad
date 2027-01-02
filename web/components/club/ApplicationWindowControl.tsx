"use client";

import { ActionPanel } from "@/components/applications/ActionPanel";
import { setApplicationsOpenOverride } from "@/app/(app)/actions/recruitment";

export function ApplicationWindowControl({ clubId, isOpen, override }: { clubId: string; isOpen: boolean; override: boolean | null }) {
  const nextValue = isOpen ? "false" : "true";
  return <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-sm border border-rule bg-surface-sunken p-3">
    <div>
      <p className="text-[13px] font-semibold text-ink">Applications are {isOpen ? "open" : "closed"}</p>
      <p className="meta mt-0.5 text-ink-3">{override === null ? "Following the dates listed for this club." : "Manually set by a club officer."}</p>
    </div>
    <div className="flex flex-wrap items-center gap-2">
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

import type { Metadata } from "next";
import { Suspense } from "react";
import { PageContainer } from "@/components/quad/PageHeader";
import { getClubIndex } from "@/lib/data/clubs";
import { getGoogleStatus } from "@/lib/data/shell";
import { getReminders, getTrackerEntries, getViewer } from "@/lib/data/user";
import { createClient } from "@/lib/supabase/server";
import { isEmailConfigured } from "@/lib/env";
import type { StatusHistory } from "@/lib/types";
import { TrackerSkeleton, TrackerView } from "./tracker-view";

export const metadata: Metadata = { title: "Tracker" };

async function TrackerData() {
  const viewer = await getViewer();
  const [entries, index, reminders, google] = await Promise.all([getTrackerEntries(), getClubIndex(), getReminders(), viewer ? getGoogleStatus(viewer.userId) : null]);
  const supabase = await createClient();
  let history: StatusHistory[] = [];
  if (supabase && entries.length) {
    const { data } = await supabase.from("tracker_status_history").select("*").in("entry_id", entries.map((e) => e.id)).order("changed_at");
    history = (data ?? []).map((r) => ({ id: r.id, entryId: r.entry_id, fromStatus: r.from_status, toStatus: r.to_status, outcome: r.outcome, changedAt: r.changed_at }));
  }
  const clubs = index.ok ? index.clubs : [];
  return (
    <TrackerView
      entries={entries}
      clubs={clubs}
      reminders={reminders}
      history={history}
      savedClubIds={[]}
      channels={{ google: Boolean(google?.connected) && (viewer?.profile?.googleIncludeReminders ?? true), email: isEmailConfigured() && Boolean(viewer?.profile?.emailReminders) }}
      loadError={!index.ok}
    />
  );
}

export default function TrackerPage() {
  return (
    <PageContainer wide>
      <Suspense fallback={<TrackerSkeleton />}>
        <TrackerData />
      </Suspense>
    </PageContainer>
  );
}

import type { Metadata } from "next";
import { Suspense } from "react";
import { PageContainer } from "@/components/quad/PageHeader";
import { getClubIndex } from "@/lib/data/clubs";
import { getReminders, getTrackerEntries } from "@/lib/data/user";
import { createClient } from "@/lib/supabase/server";
import type { StatusHistory } from "@/lib/types";
import { TrackerSkeleton, TrackerView } from "./tracker-view";

export const metadata: Metadata = { title: "Tracker" };

async function TrackerData() {
  const [entries, index, reminders] = await Promise.all([getTrackerEntries(), getClubIndex(), getReminders()]);
  const supabase = await createClient();
  let history: StatusHistory[] = [];
  if (supabase && entries.length) {
    const { data } = await supabase.from("tracker_status_history").select("*").in("entry_id", entries.map((e) => e.id)).order("changed_at", { ascending: false }).limit(100);
    history = (data ?? []).map((r) => ({ id: r.id, entryId: r.entry_id, fromStatus: r.from_status, toStatus: r.to_status, outcome: r.outcome, changedAt: r.changed_at, source: r.source ?? "student" })).reverse();
  }
  const clubs = index.ok ? index.clubs : [];
  return (
    <TrackerView
      entries={entries}
      clubs={clubs}
      reminders={reminders}
      history={history}
      savedClubIds={[]}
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

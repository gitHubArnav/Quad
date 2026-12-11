import type { Metadata } from "next";
import { Suspense } from "react";
import { PageContainer } from "@/components/quad/PageHeader";
import { getClubIndex } from "@/lib/data/clubs";
import { getUserClubs } from "@/lib/data/user";
import { SavedSkeleton, SavedView } from "./saved-view";

export const metadata: Metadata = { title: "Saved" };

async function SavedData() {
  const [index, userClubs] = await Promise.all([getClubIndex(), getUserClubs()]);
  const clubs = index.ok ? index.clubs : [];
  const savedAt: Record<string, string | null> = {};
  for (const uc of userClubs) if (uc.saved) savedAt[uc.clubId] = uc.savedAt;
  return <SavedView clubs={clubs} savedAt={savedAt} loadError={!index.ok} />;
}

export default function SavedPage() {
  return (
    <PageContainer>
      <Suspense fallback={<SavedSkeleton />}>
        <SavedData />
      </Suspense>
    </PageContainer>
  );
}

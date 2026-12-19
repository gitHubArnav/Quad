import type { Metadata } from "next";
import { Suspense } from "react";
import { PageContainer } from "@/components/quad/PageHeader";
import { Skeleton } from "@/components/ui/Bits";
import { getUserClubs, getViewer } from "@/lib/data/user";
import { ProfileView } from "./profile-view";

export const metadata: Metadata = { title: "Profile" };

async function ProfileData() {
  const [viewer, userClubs] = await Promise.all([getViewer(), getUserClubs()]);
  if (!viewer?.profile) return null;
  return <ProfileView profile={viewer.profile} email={viewer.email} hiddenCount={userClubs.filter((c) => c.dismissed).length} />;
}

export default function ProfilePage() {
  return (
    <PageContainer className="max-w-[720px]!">
      <Suspense
        fallback={
          <div aria-busy="true">
            <Skeleton className="h-10 w-64" />
            <Skeleton className="mt-8 h-64 w-full" />
          </div>
        }
      >
        <ProfileData />
      </Suspense>
    </PageContainer>
  );
}

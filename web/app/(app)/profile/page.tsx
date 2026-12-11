import type { Metadata } from "next";
import { Suspense } from "react";
import { PageContainer } from "@/components/quad/PageHeader";
import { Skeleton } from "@/components/ui/Bits";
import { getMajorsList } from "@/lib/data/clubs";
import { getUserClubs, getViewer } from "@/lib/data/user";
import { MAJORS } from "@/lib/taxonomy";
import { ProfileView } from "./profile-view";

export const metadata: Metadata = { title: "Profile" };

async function ProfileData() {
  const [viewer, dbMajors, userClubs] = await Promise.all([getViewer(), getMajorsList(), getUserClubs()]);
  if (!viewer?.profile) return null;
  const majors = [...new Set([...dbMajors, ...MAJORS.map((m) => m.name)])].filter((m) => m !== "Undeclared").sort();
  return <ProfileView profile={viewer.profile} email={viewer.email} majors={majors} hiddenCount={userClubs.filter((c) => c.dismissed).length} />;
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

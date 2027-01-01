import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ClubWorkspace } from "@/components/club/ClubWorkspace";
import { ClubWorkspaceLoading } from "@/components/club/ClubWorkspaceLoading";
import { getClubPortalSession } from "@/lib/data/club-portal";

/** Keep the club workspace available to assigned officers and platform admins. */
export default function ClubPortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<ClubWorkspaceLoading />}>
      <AssignedClubWorkspace>{children}</AssignedClubWorkspace>
    </Suspense>
  );
}

async function AssignedClubWorkspace({ children }: { children: React.ReactNode }) {
  const portal = await getClubPortalSession();
  if (!portal) redirect("/club-login");

  // Platform admins receive the all-club review workspace; other accounts need
  // an explicit officer assignment before entering /club/*.
  if ((portal.assignmentError && !portal.isPlatformAdmin) || !portal.clubIds.length) redirect("/for-you");
  return <ClubWorkspace email={portal.user.email ?? ""}>{children}</ClubWorkspace>;
}

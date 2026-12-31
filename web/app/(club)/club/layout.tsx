import { redirect } from "next/navigation";
import { ClubWorkspace } from "@/components/club/ClubWorkspace";
import { getClubPortalSession } from "@/lib/data/club-portal";

/** Keep the club workspace available only to assigned officers and Quad admins. */
export default async function ClubPortalLayout({ children }: { children: React.ReactNode }) {
  const portal = await getClubPortalSession();
  if (!portal) redirect("/club-login");

  // Club workspace access is scoped to an explicit officer assignment. A
  // platform-admin role alone must not turn an applicant session into a club
  // session when someone visits /club/* directly.
  if (portal.assignmentError || !portal.clubIds.length) redirect("/for-you");
  return <ClubWorkspace email={portal.user.email ?? ""}>{children}</ClubWorkspace>;
}

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/** Keep the club workspace available only to assigned officers and Quad admins. */
export default async function ClubPortalLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  if (!supabase) redirect("/club-login");

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/club-login");

  const { data: assignments, error } = await supabase
    .from("club_admins")
    .select("club_id")
    .eq("user_id", user.id)
    .limit(1);

  // Club workspace access is scoped to an explicit officer assignment. A
  // platform-admin role alone must not turn an applicant session into a club
  // session when someone visits /club/* directly.
  if (error || !assignments?.length) redirect("/for-you");
  return children;
}

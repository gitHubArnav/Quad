import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/** Keep the club workspace available only to assigned officers and Quad admins. */
export default async function ClubPortalLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  if (!supabase) redirect("/club-login");

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/club-login");

  const [{ data: assignments }, { data: profile }] = await Promise.all([
    supabase.from("club_admins").select("club_id").eq("user_id", user.id).limit(1),
    supabase.from("profiles").select("role").eq("id", user.id).maybeSingle(),
  ]);

  if (profile?.role !== "admin" && !assignments?.length) redirect("/for-you");
  return children;
}

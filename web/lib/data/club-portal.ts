import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

/** Deduplicate officer auth and assignment checks across the club layout and page. */
export const getClubPortalSession = cache(async () => {
  const supabase = await createClient();
  if (!supabase) return null;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  const isPlatformAdmin = profile?.role === "admin";
  const { data: assignments, error } = await supabase
    .from("club_admins")
    .select("club_id")
    .eq("user_id", user.id);
  let clubIds = [...new Set((assignments ?? []).map((row) => String(row.club_id)))];
  if (isPlatformAdmin) {
    // Platform admins can enter the all-club workspace even when the service
    // role client is not configured in this deployment. The regular session
    // can read the public club directory, so use it as the fallback source.
    const admin = createAdminClient();
    const { data: clubs } = await (admin ?? supabase).from("clubs").select("id");
    clubIds = [...new Set((clubs ?? []).map((row) => String(row.id)))];
  }
  return {
    supabase,
    user,
    assignmentError: error,
    clubIds,
    isPlatformAdmin,
  };
});

import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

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
  const clubIds = [...new Set((assignments ?? []).map((row) => String(row.club_id)))];
  return {
    supabase,
    user,
    assignmentError: error,
    clubIds,
    isPlatformAdmin,
  };
});

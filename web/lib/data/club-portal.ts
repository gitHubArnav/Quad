import "server-only";
import { cache } from "react";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const QUAD_TEAM_ACCOUNT = "quad.ucla@gmail.com";

/** Deduplicate officer auth and assignment checks across the club layout and page. */
export const getClubPortalSession = cache(async () => {
  const supabase = await createClient();
  if (!supabase) return null;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  const isPlatformAdmin = profile?.role === "admin";
  let { data: assignments, error } = await supabase
    .from("club_admins")
    .select("club_id")
    .eq("user_id", user.id);
  // Repair the sample workspace assignment if its one-time migration was not
  // applied in production. This is restricted to the Quad Team account and
  // the sample club; all subsequent access still uses normal officer RLS.
  if (user.email?.trim().toLowerCase() === QUAD_TEAM_ACCOUNT && !assignments?.length) {
    const [{ data: sampleClub }, admin] = await Promise.all([
      supabase.from("clubs").select("id").ilike("name", "Quad Team").maybeSingle(),
      Promise.resolve(createAdminClient()),
    ]);
    if (sampleClub && admin) {
      const { error: repairError } = await admin
        .from("club_admins")
        .upsert({ club_id: sampleClub.id, user_id: user.id }, { onConflict: "club_id,user_id", ignoreDuplicates: true });
      if (repairError) {
        console.error("Quad Team workspace assignment repair failed", repairError.code);
      } else {
        const refreshed = await supabase.from("club_admins").select("club_id").eq("user_id", user.id);
        assignments = refreshed.data;
        error = refreshed.error;
      }
    }
  }
  const clubIds = [...new Set((assignments ?? []).map((row) => String(row.club_id)))];
  return {
    supabase,
    user,
    assignmentError: error,
    clubIds,
    isPlatformAdmin,
  };
});

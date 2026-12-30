import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

function csvCell(value: unknown): string {
  const text = value == null ? "" : String(value);
  return `"${text.replaceAll('"', '""')}"`;
}

export async function GET(request: Request) {
  const supabase = await createClient();
  if (!supabase) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const clubId = new URL(request.url).searchParams.get("clubId")?.trim();
  if (!clubId) return NextResponse.json({ error: "Club is required" }, { status: 400 });
  const { data: assignment } = await supabase.from("club_admins").select("club_id").eq("user_id", user.id).eq("club_id", clubId).maybeSingle();
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (!assignment && profile?.role !== "admin") return NextResponse.json({ error: "You are not assigned to this club" }, { status: 403 });
  const [{ data: club }, { data: applications }] = await Promise.all([
    supabase.from("clubs").select("name").eq("id", clubId).maybeSingle(),
    supabase.from("club_applications").select("id, user_id, status, review_status, created_at").eq("club_id", clubId).eq("status", "submitted").neq("review_status", "withdrawn").order("created_at"),
  ]);
  if (!club) return NextResponse.json({ error: "Club not found" }, { status: 404 });
  const applicationIds = (applications ?? []).map((row) => String(row.id));
  const userIds = [...new Set((applications ?? []).map((row) => String(row.user_id)))];
  const [{ data: profiles }, { data: prompts }, { data: answers }, { data: files }] = applicationIds.length ? await Promise.all([
    supabase.from("profiles").select("id, email, display_name, year, majors").in("id", userIds),
    supabase.from("club_application_prompts").select("id, prompt").eq("club_id", clubId).order("sort_order"),
    supabase.from("club_application_answers").select("application_id, prompt_id, answer").in("application_id", applicationIds),
    supabase.from("club_application_files").select("application_id, storage_path").in("application_id", applicationIds),
  ]) : [{ data: [] }, { data: [] }, { data: [] }, { data: [] }];
  const profileById = new Map((profiles ?? []).map((row) => [String(row.id), row]));
  const promptsList = prompts ?? [];
  const answerByKey = new Map((answers ?? []).map((row) => [`${row.application_id}:${row.prompt_id}`, String(row.answer)]));
  const fileByApp = new Map((files ?? []).map((row) => [String(row.application_id), String(row.storage_path)]));
  const headers = ["Applicant name", "Email", "Year", "Majors", "Submitted at", ...promptsList.map((row) => String(row.prompt)), "Resume PDF (link)"];
  const lines = [headers.map(csvCell).join(",")];
  for (const app of applications ?? []) {
    const applicant = profileById.get(String(app.user_id));
    const path = fileByApp.get(String(app.id));
    let resumeUrl = "";
    if (path) {
      const { data } = await supabase.storage.from("application-resumes").createSignedUrl(path, 60 * 60 * 24 * 7, { download: true });
      resumeUrl = data?.signedUrl ?? "";
    }
    lines.push([
      applicant?.display_name ?? "", applicant?.email ?? "", applicant?.year ?? "", Array.isArray(applicant?.majors) ? applicant.majors.join("; ") : "", app.created_at,
      ...promptsList.map((row) => answerByKey.get(`${app.id}:${row.id}`) ?? ""), resumeUrl,
    ].map(csvCell).join(","));
  }
  const safeName = String(club.name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "club";
  return new NextResponse(`\uFEFF${lines.join("\r\n")}`, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${safeName}-applicants.csv"`, "cache-control": "no-store" } });
}

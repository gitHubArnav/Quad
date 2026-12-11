import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { Club } from "@/lib/clubs";

/** Load published club records and their real, club-supplied calendar dates. */
export async function loadPublicClubDirectory(): Promise<Club[] | null> {
  const supabase = createSupabaseBrowserClient();
  if (!supabase) return null;
  const { data: rows, error } = await supabase.from("clubs").select("*").order("name");
  if (error) throw error;
  if (!rows?.length) return null;
  const ids = rows.map((row) => row.id);
  const { data: eventRows, error: eventError } = await supabase.from("club_events").select("club_id,title,starts_at").in("club_id", ids);
  if (eventError) throw eventError;
  const eventsByClub = new Map<string, Club["events"]>();
  for (const event of eventRows ?? []) {
    const start = new Date(event.starts_at);
    const date = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, "0")}-${String(start.getDate()).padStart(2, "0")}`;
    const time = `${String(start.getHours()).padStart(2, "0")}:${String(start.getMinutes()).padStart(2, "0")}`;
    eventsByClub.set(event.club_id, [...(eventsByClub.get(event.club_id) ?? []), { date, time, title: event.title }]);
  }
  return rows.map((row) => ({
    id: row.id,
    organizationId: row.organization_id,
    name: row.name,
    groups: row.organization_categories ?? [],
    categoryTags: row.category_tags ?? [],
    membershipType: row.membership_type,
    applicationStatus: row.application_status,
    applicationOpensAt: row.application_opens_at,
    applicationDeadline: row.application_deadline,
    applicationType: row.application_type ?? "",
    applyUrl: row.apply_url ?? "",
    firstYearFriendly: row.first_year_friendly,
    experienceRequired: row.experience_required,
    lastVerifiedAt: row.last_verified_at,
    description: row.description ?? "",
    logoUrl: row.logo_url ?? "",
    website: row.website ?? "",
    majors: row.majors ?? [],
    commitment: row.weekly_hours === null ? null : Number(row.weekly_hours),
    selectivity: row.selectivity,
    recruitingWindow: row.recruiting_window ?? "",
    application: row.application_details ?? "",
    events: eventsByClub.get(row.id) ?? [],
  }));
}

/** Saved club reads are scoped to auth.uid() by Supabase RLS. */
export async function loadMySavedClubs() {
  const supabase = createSupabaseBrowserClient();
  if (!supabase) return null;
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) return null;
  const { data: shelf, error: shelfError } = await supabase.from("user_clubs").select("club_id").eq("user_id", user.id).eq("saved", true);
  if (!shelfError) {
    const { data: notes } = await supabase.from("saved_clubs").select("club_id,note").eq("user_id", user.id);
    const noteByClub = new Map((notes ?? []).map((row) => [row.club_id, row.note]));
    return (shelf ?? []).map((row) => ({ ...row, note: noteByClub.get(row.club_id) ?? "" }));
  }
  const { data, error } = await supabase.from("saved_clubs").select("club_id,note").eq("user_id", user.id);
  if (error) throw error;
  return data ?? [];
}

export async function loadMyApplicationStatuses() {
  const supabase = createSupabaseBrowserClient();
  if (!supabase) return null;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data, error } = await supabase.from("club_applications").select("club_id,status").eq("user_id", user.id);
  if (error) throw error;
  return Object.fromEntries((data ?? []).map((application) => [application.club_id, application.status])) as Record<string, string>;
}

export async function saveClubForCurrentUser(clubId: string) {
  const supabase = createSupabaseBrowserClient();
  if (!supabase) return false;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return false;
  const { error: shelfError } = await supabase.from("user_clubs").upsert({ user_id: user.id, club_id: clubId, saved: true, saved_at: new Date().toISOString() }, { onConflict: "user_id,club_id" });
  if (shelfError && shelfError.code !== "42P01") throw shelfError;
  const { error } = await supabase.from("saved_clubs").upsert({ user_id: user.id, club_id: clubId }, { onConflict: "user_id,club_id" });
  if (error) throw error;
  const { error: applicationError } = await supabase.from("club_applications").upsert({ user_id: user.id, club_id: clubId, status: "saved" }, { onConflict: "user_id,club_id", ignoreDuplicates: true });
  if (applicationError) throw applicationError;
  return true;
}

export async function removeSavedClubForCurrentUser(clubId: string) {
  const supabase = createSupabaseBrowserClient();
  if (!supabase) return false;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return false;
  const { error: shelfError } = await supabase.from("user_clubs").update({ saved: false, saved_at: null }).eq("user_id", user.id).eq("club_id", clubId);
  if (shelfError && shelfError.code !== "42P01") throw shelfError;
  const { error } = await supabase.from("saved_clubs").delete().eq("user_id", user.id).eq("club_id", clubId);
  if (error) throw error;
  return true;
}

export async function saveClubNoteForCurrentUser(clubId: string, note: string) {
  const supabase = createSupabaseBrowserClient();
  if (!supabase) return false;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return false;
  const { error } = await supabase.from("saved_clubs").upsert({ user_id: user.id, club_id: clubId, note }, { onConflict: "user_id,club_id" });
  if (error) throw error;
  return true;
}

export async function loadMyTrackerEntries() {
  const supabase = createSupabaseBrowserClient();
  if (!supabase) return null;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data, error } = await supabase.from("tracker_entries").select("id,club_id,pipeline,status,result_outcome,notes,coffee_chat_at,interview_at,created_at,updated_at").eq("user_id", user.id).order("updated_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function trackClubForCurrentUser(clubId: string, pipeline: "application" | "open" = "application") {
  const supabase = createSupabaseBrowserClient();
  if (!supabase) return false;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return false;
  const { error: shelfError } = await supabase.from("user_clubs").upsert({ user_id: user.id, club_id: clubId, saved: true, saved_at: new Date().toISOString() }, { onConflict: "user_id,club_id" });
  if (shelfError) throw shelfError;
  const { error } = await supabase.from("tracker_entries").upsert({ user_id: user.id, club_id: clubId, pipeline, status: "interested" }, { onConflict: "user_id,club_id", ignoreDuplicates: true });
  if (error) throw error;
  return true;
}

export async function updateTrackerStatus(entryId: string, status: string, resultOutcome?: string | null) {
  const supabase = createSupabaseBrowserClient();
  if (!supabase) return false;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return false;
  const { data: oldEntry, error: readError } = await supabase.from("tracker_entries").select("status").eq("id", entryId).eq("user_id", user.id).single();
  if (readError) throw readError;
  const { error } = await supabase.from("tracker_entries").update({ status, result_outcome: resultOutcome ?? null, updated_at: new Date().toISOString() }).eq("id", entryId).eq("user_id", user.id);
  if (error) throw error;
  const { error: historyError } = await supabase.from("tracker_status_history").insert({ entry_id: entryId, from_status: oldEntry.status, to_status: status, outcome: resultOutcome ?? null });
  if (historyError) throw historyError;
  return true;
}

export async function updateTrackerNote(entryId: string, note: string) {
  const supabase = createSupabaseBrowserClient();
  if (!supabase) return false;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return false;
  const { error } = await supabase.from("tracker_entries").update({ notes: note, updated_at: new Date().toISOString() }).eq("id", entryId).eq("user_id", user.id);
  if (error) throw error;
  return true;
}

export async function stopTrackingClub(entryId: string) {
  const supabase = createSupabaseBrowserClient();
  if (!supabase) return false;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return false;
  const { error } = await supabase.from("tracker_entries").delete().eq("id", entryId).eq("user_id", user.id);
  if (error) throw error;
  return true;
}

/** Club admins can only read applications for clubs assigned in club_admins. */
export async function loadApplicationsForClub(clubId: string) {
  const supabase = createSupabaseBrowserClient();
  if (!supabase) throw new Error("Supabase is not configured.");
  const { data, error } = await supabase.from("club_applications").select("id,user_id,club_id,status,note,created_at").eq("club_id", clubId).order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function loadClubAdminDashboard() {
  const supabase = createSupabaseBrowserClient();
  if (!supabase) throw new Error("Supabase is not configured.");
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Sign in with your club account to continue.");
  const { data: profile, error: profileError } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (profileError) throw profileError;
  if (profile?.role !== "club_admin") throw new Error("This account does not have club administrator access.");
  const { data: assignments, error: assignmentError } = await supabase.from("club_admins").select("club_id").eq("user_id", user.id);
  if (assignmentError) throw assignmentError;
  const clubIds = (assignments ?? []).map((row) => row.club_id);
  if (!clubIds.length) return [];
  const [{ data: clubsForAdmin, error: clubsError }, { data: applications, error: applicationsError }] = await Promise.all([
    supabase.from("clubs").select("id,name").in("id", clubIds).order("name"),
    supabase.from("club_applications").select("id,user_id,club_id,status,created_at").in("club_id", clubIds).order("created_at", { ascending: false }),
  ]);
  if (clubsError) throw clubsError;
  if (applicationsError) throw applicationsError;
  const applicantIds = Array.from(new Set((applications ?? []).map((application) => application.user_id)));
  const applicationIds = (applications ?? []).map((application) => application.id);
  const { data: applicants, error: applicantsError } = applicantIds.length
    ? await supabase.from("profiles").select("id,email,major,resume_path").in("id", applicantIds)
    : { data: [], error: null };
  if (applicantsError) throw applicantsError;
  const { data: files, error: filesError } = applicationIds.length
    ? await supabase.from("club_application_files").select("id,application_id,file_name,storage_path").in("application_id", applicationIds)
    : { data: [], error: null };
  if (filesError) throw filesError;
  const { data: answers, error: answersError } = applicationIds.length
    ? await supabase.from("club_application_answers").select("application_id,prompt_id,answer").in("application_id", applicationIds)
    : { data: [], error: null };
  if (answersError) throw answersError;
  const promptIds = Array.from(new Set((answers ?? []).map((answer) => answer.prompt_id)));
  const { data: prompts, error: promptsError } = promptIds.length
    ? await supabase.from("club_application_prompts").select("id,prompt").in("id", promptIds)
    : { data: [], error: null };
  if (promptsError) throw promptsError;
  const promptById = new Map((prompts ?? []).map((prompt) => [prompt.id, prompt.prompt]));
  const applicantById = new Map((applicants ?? []).map((applicant) => [applicant.id, applicant]));
  return (clubsForAdmin ?? []).map((club) => ({
    ...club,
    applications: (applications ?? []).filter((application) => application.club_id === club.id).map((application) => ({
      ...application,
      applicant: applicantById.get(application.user_id),
      files: (files ?? []).filter((file) => file.application_id === application.id),
      answers: (answers ?? []).filter((answer) => answer.application_id === application.id).map((answer) => ({ prompt: promptById.get(answer.prompt_id) ?? "Club prompt", answer: answer.answer })),
    })),
  }));
}

export type StudentProfile = {
  full_name: string;
  email: string;
  graduation_year: number | null;
  major: string;
  minor: string;
  linkedin_url: string;
  portfolio_url: string;
  resume_path: string | null;
  reusable_answers: Record<string, string>;
};

export async function loadStudentProfile(): Promise<StudentProfile | null> {
  const supabase = createSupabaseBrowserClient();
  if (!supabase) return null;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data, error } = await supabase.from("profiles").select("full_name,email,graduation_year,major,minor,linkedin_url,portfolio_url,resume_path,reusable_answers").eq("id", user.id).maybeSingle();
  if (error) throw error;
  return data as StudentProfile | null;
}

export async function saveStudentProfile(profile: Omit<StudentProfile, "email" | "resume_path">) {
  const supabase = createSupabaseBrowserClient();
  if (!supabase) return false;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return false;
  const { error } = await supabase.from("profiles").update({ ...profile, email: user.email }).eq("id", user.id);
  if (error) throw error;
  return true;
}

export async function uploadStudentResume(file: File) {
  const supabase = createSupabaseBrowserClient();
  if (!supabase) throw new Error("Connect Supabase to upload a resume.");
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Sign in with your UCLA Google account first.");
  const path = `${user.id}/profile/${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
  const { error: uploadError } = await supabase.storage.from("quad-application-files").upload(path, file, { contentType: file.type, upsert: false });
  if (uploadError) throw uploadError;
  const { error: profileError } = await supabase.from("profiles").update({ resume_path: path }).eq("id", user.id);
  if (profileError) throw profileError;
  return path;
}

export type ApplicationPrompt = { id: string; prompt: string; required: boolean; max_words: number | null; sort_order: number };
export type ApplicationRequirement = { id: string; title: string; required: boolean; sort_order: number };

export async function loadApplicationWorkspace(clubId: string) {
  const supabase = createSupabaseBrowserClient();
  if (!supabase) return null;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: existingApplication, error: lookupError } = await supabase.from("club_applications").select("id,status,note,submitted_at,created_at").eq("user_id", user.id).eq("club_id", clubId).maybeSingle();
  if (lookupError) throw lookupError;
  const { data: application, error: applicationError } = existingApplication
    ? { data: existingApplication, error: null }
    : await supabase.from("club_applications").insert({ user_id: user.id, club_id: clubId, status: "saved" }).select("id,status,note,submitted_at,created_at").single();
  if (applicationError) throw applicationError;
  const { data: clubRecord, error: clubError } = await supabase.from("clubs").select("membership_type").eq("id", clubId).maybeSingle();
  if (clubError) throw clubError;
  const outcome = application.status === "accepted" ? "accepted" : application.status === "rejected" ? "rejected" : application.status === "withdrawn" ? "withdrawn" : null;
  const trackerStatus = outcome ? "result" : application.status === "submitted" ? "applied" : application.status === "interview" ? "interview" : "interested";
  const { error: shelfError } = await supabase.from("user_clubs").upsert({ user_id: user.id, club_id: clubId, saved: true, saved_at: new Date().toISOString() }, { onConflict: "user_id,club_id" });
  if (shelfError) throw shelfError;
  const { error: trackerError } = await supabase.from("tracker_entries").upsert({ user_id: user.id, club_id: clubId, pipeline: clubRecord?.membership_type === "open" ? "open" : "application", status: trackerStatus, result_outcome: outcome }, { onConflict: "user_id,club_id", ignoreDuplicates: true });
  if (trackerError) throw trackerError;
  const [{ data: prompts, error: promptError }, { data: requirements, error: requirementError }, { data: answers, error: answerError }, { data: checklist, error: checklistError }, { data: files, error: fileError }, { data: profile, error: profileError }] = await Promise.all([
    supabase.from("club_application_prompts").select("id,prompt,required,max_words,sort_order").eq("club_id", clubId).order("sort_order"),
    supabase.from("club_application_requirements").select("id,title,required,sort_order").eq("club_id", clubId).order("sort_order"),
    supabase.from("club_application_answers").select("prompt_id,answer").eq("application_id", application.id),
    supabase.from("club_application_checklist").select("requirement_id,completed").eq("application_id", application.id),
    supabase.from("club_application_files").select("id,file_name,storage_path,content_type,size_bytes,created_at").eq("application_id", application.id),
    supabase.from("profiles").select("full_name,email,graduation_year,major,minor,linkedin_url,portfolio_url,resume_path,reusable_answers").eq("id", user.id).maybeSingle(),
  ]);
  if (promptError) throw promptError;
  if (requirementError) throw requirementError;
  if (answerError) throw answerError;
  if (checklistError) throw checklistError;
  if (fileError) throw fileError;
  if (profileError) throw profileError;
  return {
    application,
    prompts: (prompts ?? []) as ApplicationPrompt[],
    requirements: (requirements ?? []) as ApplicationRequirement[],
    answers: Object.fromEntries((answers ?? []).map((answer) => [answer.prompt_id, answer.answer])) as Record<string, string>,
    checklist: Object.fromEntries((checklist ?? []).map((item) => [item.requirement_id, item.completed])) as Record<string, boolean>,
    files: files ?? [],
    profile: profile as StudentProfile | null,
  };
}

export async function saveApplicationStatus(applicationId: string, status: string, submitted = false) {
  const supabase = createSupabaseBrowserClient();
  if (!supabase) return false;
  const update = submitted ? { status, submitted_at: new Date().toISOString(), updated_at: new Date().toISOString() } : { status, updated_at: new Date().toISOString() };
  const { data: application, error: readError } = await supabase.from("club_applications").select("user_id,club_id").eq("id", applicationId).single();
  if (readError) throw readError;
  const { error } = await supabase.from("club_applications").update(update).eq("id", applicationId);
  if (error) throw error;
  const outcome = status === "accepted" || status === "rejected" || status === "withdrawn" ? status : null;
  const trackerStatus = outcome ? "result" : status === "submitted" ? "applied" : status === "interview" ? "interview" : "interested";
  const { data: oldEntry } = await supabase.from("tracker_entries").select("id,status").eq("user_id", application.user_id).eq("club_id", application.club_id).maybeSingle();
  const { data: { user } } = await supabase.auth.getUser();
  if (user && user.id === application.user_id) {
    const { error: trackerError } = await supabase.from("tracker_entries").upsert({ user_id: user.id, club_id: application.club_id, pipeline: "application", status: trackerStatus, result_outcome: outcome }, { onConflict: "user_id,club_id" });
    if (trackerError) throw trackerError;
    if (oldEntry && oldEntry.status !== trackerStatus) {
      const { error: historyError } = await supabase.from("tracker_status_history").insert({ entry_id: oldEntry.id, from_status: oldEntry.status, to_status: trackerStatus, outcome });
      if (historyError) throw historyError;
    }
  }
  return true;
}

export async function saveApplicationNote(applicationId: string, note: string) {
  const supabase = createSupabaseBrowserClient();
  if (!supabase) return false;
  const { error } = await supabase.from("club_applications").update({ note, updated_at: new Date().toISOString() }).eq("id", applicationId);
  if (error) throw error;
  return true;
}

export async function saveApplicationAnswer(applicationId: string, promptId: string, answer: string) {
  const supabase = createSupabaseBrowserClient();
  if (!supabase) return false;
  const { error } = await supabase.from("club_application_answers").upsert({ application_id: applicationId, prompt_id: promptId, answer, updated_at: new Date().toISOString() }, { onConflict: "application_id,prompt_id" });
  if (error) throw error;
  return true;
}

export async function saveApplicationChecklist(applicationId: string, requirementId: string, completed: boolean) {
  const supabase = createSupabaseBrowserClient();
  if (!supabase) return false;
  const { error } = await supabase.from("club_application_checklist").upsert({ application_id: applicationId, requirement_id: requirementId, completed, updated_at: new Date().toISOString() }, { onConflict: "application_id,requirement_id" });
  if (error) throw error;
  return true;
}

export async function uploadApplicationFile(applicationId: string, file: File) {
  const supabase = createSupabaseBrowserClient();
  if (!supabase) throw new Error("Connect Supabase to attach application files.");
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Sign in with your UCLA Google account first.");
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const path = `${user.id}/${applicationId}/${crypto.randomUUID()}-${safeName}`;
  const { error: uploadError } = await supabase.storage.from("quad-application-files").upload(path, file, { contentType: file.type, upsert: false });
  if (uploadError) throw uploadError;
  const { data, error } = await supabase.from("club_application_files").insert({ application_id: applicationId, storage_path: path, file_name: file.name, content_type: file.type, size_bytes: file.size }).select("id,file_name,content_type,size_bytes,created_at").single();
  if (error) {
    await supabase.storage.from("quad-application-files").remove([path]);
    throw error;
  }
  return data;
}

export async function createApplicationFileUrl(filePath: string) {
  const supabase = createSupabaseBrowserClient();
  if (!supabase) throw new Error("Supabase is not configured.");
  const { data, error } = await supabase.storage.from("quad-application-files").createSignedUrl(filePath, 60);
  if (error) throw error;
  return data.signedUrl;
}

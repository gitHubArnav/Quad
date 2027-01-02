"use server";

import type { SupabaseClient } from "@supabase/supabase-js";
import { refresh } from "next/cache";
import { revalidatePath } from "next/cache";
import { fail, ok, requireUser } from "@/lib/actions";
import { answerToPlainText, countWords, sanitizeAnswerHtml } from "@/lib/application-progress";
import { isEmailConfigured } from "@/lib/env";
import { sendNotificationEmail } from "@/lib/notification-email";
import { getClubCycles } from "@/lib/data/clubs";
import { getRecruitmentStatus } from "@/lib/recruitment";
import type { ActionResult } from "@/lib/types";

const MAX_RESUME_BYTES = 10 * 1024 * 1024;

async function isPlatformAdmin(supabase: SupabaseClient, userId: string) {
  const { data } = await supabase.from("profiles").select("role").eq("id", userId).maybeSingle();
  return data?.role === "admin";
}

function applicationWriteError(error: { code?: string; message: string } | null) {
  if (error?.code === "23514" && error.message.includes("club_applications_status_check")) {
    return "Quad’s application database needs an update before it can save or submit applications. Please try again after the database update is applied.";
  }
  return error?.message ?? "Couldn't save this application.";
}

/** Save a student's draft or submit it, including an optional PDF resume. */
export async function saveClubApplication(_previousState: ActionResult<{ status: "draft" | "submitted"; saved: boolean }>, formData: FormData): Promise<ActionResult<{ status: "draft" | "submitted"; saved: boolean }>> {
  const session = await requireUser();
  if ("error" in session) return fail(session.error);
  const { supabase, user } = session;
  const clubId = String(formData.get("clubId") ?? "").trim();
  const slug = String(formData.get("slug") ?? "").trim();
  const intent = formData.get("intent") === "submit" ? "submitted" : "draft";
  if (!clubId || !slug || clubId.length > 120) return fail("This club could not be identified.");

  const { data: club } = await supabase.from("clubs").select("id, applications_open_override").eq("id", clubId).maybeSingle();
  if (!club) return fail("This club is not available for applications yet.");
  const recruitment = getRecruitmentStatus(await getClubCycles(clubId), new Date(), typeof club.applications_open_override === "boolean" ? club.applications_open_override : null);
  if (recruitment.kind !== "open_now") return fail("Applications are not currently open for this club.");

  const { data: prompts, error: promptsError } = await supabase
    .from("club_application_prompts")
    .select("*")
    .eq("club_id", clubId)
    .order("sort_order");
  if (promptsError || !prompts?.length) return fail("This club's application questions are not set up yet.");

  const trackIds = [...new Set(formData.getAll("trackId").map(String))];
  const { data: tracks, error: trackError } = await supabase.from("club_recruitment_tracks").select("id").eq("club_id", clubId).eq("published", true);
  if (trackError && (trackIds.length || formData.getAll("portfolioUrl").some((v) => String(v).trim()))) return fail("Track and portfolio support is being updated. Please try again later.");
  if (trackIds.some((id) => !tracks?.some((track) => String(track.id) === id)) || (tracks?.length && !trackIds.length)) return fail("Choose at least one available track.");
  const answers = prompts.filter((prompt) => !prompt.track_id || trackIds.includes(String(prompt.track_id))).map((prompt) => ({
    prompt,
    answer: sanitizeAnswerHtml(String(formData.get(`answer:${prompt.id}`) ?? "").trim()),
  }));
  for (const { prompt, answer } of answers) {
    const plain = answerToPlainText(answer);
    const count = countWords(answer);
    if (intent === "submitted" && prompt.required && !plain) return fail(`Please answer: ${prompt.prompt}`);
    if (prompt.max_words && count > prompt.max_words) return fail(`Keep each answer within ${prompt.max_words} words.`);
  }

  const uploaded = formData.get("resume");
  let resume = uploaded instanceof File && uploaded.size > 0 ? uploaded : null;
  const documentId = String(formData.get("resumeDocumentId") ?? "");
  if (!resume && documentId) {
    const { data: doc } = await supabase.from("student_resume_documents").select("name, storage_path, content_type").eq("id", documentId).eq("user_id", user.id).maybeSingle();
    if (!doc) return fail("This saved resume is unavailable.");
    const { data: blob, error } = await supabase.storage.from("student-documents").download(String(doc.storage_path));
    if (error || !blob) return fail("Couldn’t read this saved resume.");
    const extension = doc.content_type === "application/pdf" ? ".pdf" : ".docx";
    resume = new File([blob], `${String(doc.name).replace(/\.(pdf|docx)$/i, "")}${extension}`, { type: String(doc.content_type) });
  }
  if (resume) {
    if (resume.size > MAX_RESUME_BYTES) return fail("Your resume must be 10 MB or smaller.");
    const pdf = resume.name.toLowerCase().endsWith(".pdf") && (await resume.slice(0, 5).text()) === "%PDF-";
    const docx = resume.name.toLowerCase().endsWith(".docx") && (await resume.slice(0, 2).text()) === "PK";
    if (!pdf && !docx) return fail("Choose a valid PDF or DOCX resume.");
  }
  const portfolioUrls = formData.getAll("portfolioUrl").map(String).map((v) => v.trim()).filter(Boolean);
  if (portfolioUrls.length > 5 || portfolioUrls.some((url) => { try { return !["https:", "http:"].includes(new URL(url).protocol); } catch { return true; } })) return fail("Add up to five valid portfolio links.");

  const { data: existing, error: findError } = await supabase
    .from("club_applications")
    .select("id, status")
    .eq("user_id", user.id)
    .eq("club_id", clubId)
    .maybeSingle();
  if (findError) return fail(findError.message);
  if (existing?.status === "submitted") return fail("This application has already been submitted.");

  let applicationId = existing?.id as string | undefined;
  if (!applicationId) {
    const { data: created, error } = await supabase
      .from("club_applications")
      .insert({ user_id: user.id, club_id: clubId, status: "draft", note: "" })
      .select("id")
      .single();
    if (error || !created) return fail(applicationWriteError(error));
    applicationId = created.id as string;
  }

  const { error: clearAnswersError } = await supabase
    .from("club_application_answers")
    .delete()
    .eq("application_id", applicationId);
  if (clearAnswersError) return fail(clearAnswersError.message);
  const answerRows = answers.filter(({ answer }) => answerToPlainText(answer)).map(({ prompt, answer }) => ({
    application_id: applicationId,
    prompt_id: prompt.id,
    answer,
  }));
  if (answerRows.length) {
    const { error } = await supabase.from("club_application_answers").insert(answerRows);
    if (error) return fail(error.message);
  }

  if (resume) {
    const extension = resume.name.toLowerCase().endsWith(".pdf") ? "pdf" : "docx";
    const contentType = extension === "pdf" ? "application/pdf" : "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    const storagePath = `${user.id}/${applicationId}/resume.${extension}`;
    const { error: uploadError } = await supabase.storage
      .from("application-resumes")
      .upload(storagePath, resume, { contentType, upsert: true });
    if (uploadError) return fail(uploadError.message);
    await supabase.from("club_application_files").delete().eq("application_id", applicationId);
    const { error: fileError } = await supabase.from("club_application_files").insert({
      application_id: applicationId,
      storage_path: storagePath,
      file_name: resume.name,
      content_type: contentType,
      size_bytes: resume.size,
    });
    if (fileError) return fail(fileError.message);
  }

  const status = intent;
  const { error: updateError } = await supabase
    .from("club_applications")
    .update(trackError ? { status } : { status, track_ids: trackIds, portfolio_urls: portfolioUrls })
    .eq("id", applicationId)
    .eq("user_id", user.id);
  if (updateError) return fail(applicationWriteError(updateError));

  revalidatePath(`/clubs/${slug}/apply`);
  revalidatePath("/applications");
  revalidatePath("/tracker");
  refresh();
  return ok({ status, saved: true });
}

/** Applicants may withdraw a pending submission until the club's application deadline. */
export async function withdrawClubApplication(_previousState: ActionResult<{ withdrawn: boolean }>, formData: FormData): Promise<ActionResult<{ withdrawn: boolean }>> {
  const session = await requireUser();
  if ("error" in session) return fail(session.error);
  const applicationId = String(formData.get("applicationId") ?? "").trim();
  if (!applicationId) return fail("We couldn't identify this application. Refresh and try again.");
  const { data: application, error: applicationError } = await session.supabase
    .from("club_applications")
    .select("id, club_id, status, review_status")
    .eq("id", applicationId)
    .eq("user_id", session.user.id)
    .maybeSingle();
  if (applicationError) return fail("We couldn't load this application. Refresh and try again.");
  if (!application) return fail("This application could not be found.");
  if (application.status !== "submitted" || application.review_status !== "applied") return fail("Only an application awaiting review can be withdrawn.");
  const { data: club, error: clubError } = await session.supabase.from("clubs").select("application_deadline_at").eq("id", application.club_id).maybeSingle();
  if (clubError && application.club_id !== "quad") return fail("This club's withdrawal deadline is unavailable. Contact support if you think this is an error.");
  const deadline = club?.application_deadline_at
    ? new Date(club.application_deadline_at).getTime()
    : application.club_id === "quad" ? Date.parse("2027-01-02T07:59:59.000Z") : NaN;
  if (!Number.isFinite(deadline)) return fail("This club hasn't provided a withdrawal deadline.");
  if (Date.now() >= deadline) return fail("The withdrawal deadline has passed.");
  const { data: updated, error: updateError } = await session.supabase
    .from("club_applications")
    .update({ review_status: "withdrawn" })
    .eq("id", application.id)
    .eq("user_id", session.user.id)
    .eq("status", "submitted")
    .eq("review_status", "applied")
    .select("id")
    .maybeSingle();
  if (updateError || !updated) return fail("Quad couldn't withdraw this application. The deadline may have passed or the database update may still be pending.");
  revalidatePath("/applications");
  revalidatePath("/club/applications");
  refresh();
  return ok({ withdrawn: true });
}

/** Applicants may permanently remove their own unsent draft and its private resume. */
export async function deleteDraftClubApplication(_previousState: ActionResult<{ deleted: boolean }>, formData: FormData): Promise<ActionResult<{ deleted: boolean }>> {
  const session = await requireUser();
  if ("error" in session) return fail(session.error);
  const applicationId = String(formData.get("applicationId") ?? "").trim();
  if (!applicationId) return fail("We couldn't identify this draft. Refresh and try again.");

  const { data: application, error: applicationError } = await session.supabase
    .from("club_applications")
    .select("id, status")
    .eq("id", applicationId)
    .eq("user_id", session.user.id)
    .maybeSingle();
  if (applicationError) return fail("We couldn't load this draft. Refresh and try again.");
  if (!application) return fail("This draft could not be found.");
  if (application.status !== "draft") return fail("Only drafts can be removed from the Applicant Portal.");

  const { data: files, error: filesError } = await session.supabase
    .from("club_application_files")
    .select("storage_path")
    .eq("application_id", application.id);
  if (filesError) return fail("We couldn't prepare this draft for removal. Please try again.");
  const storagePaths = (files ?? []).map((file) => String(file.storage_path)).filter(Boolean);

  const { data: deleted, error: deleteError } = await session.supabase
    .from("club_applications")
    .delete()
    .eq("id", application.id)
    .eq("user_id", session.user.id)
    .eq("status", "draft")
    .select("id")
    .maybeSingle();
  if (deleteError || !deleted) return fail("We couldn't remove this draft. The database may still need its draft-removal update.");

  if (storagePaths.length) {
    const { error: storageError } = await session.supabase.storage.from("application-resumes").remove(storagePaths);
    if (storageError) console.error("deleteDraftClubApplication: resume cleanup failed", storageError.message);
  }

  revalidatePath("/applications");
  revalidatePath("/tracker");
  refresh();
  return ok({ deleted: true });
}

/** Add a club-specific prompt. Existing prompt IDs stay stable so saved answers remain attached. */
export async function addClubApplicationPrompt(_previousState: ActionResult<null>, formData: FormData): Promise<ActionResult<null>> {
  const session = await requireUser();
  if ("error" in session) return fail(session.error);
  const clubId = String(formData.get("clubId") ?? "").trim();
  const rawPrompt = String(formData.get("prompt") ?? "").trim();
  const prompt = rawPrompt.replace(/<\/?(?!strong\b|b\b|em\b|i\b|u\b|br\b|p\b|ul\b|ol\b|li\b|a\b)[a-z][^>]*>/gi, "").replace(/<(strong|b|em|i|u|br|p|ul|ol|li)\b[^>]*>/gi, "<$1>").replace(/<a\b[^>]*href=["'](https?:\/\/[^"']+)["'][^>]*>/gi, (_tag, href: string) => `<a href="${href.replace(/&/g, "&amp;")}" target="_blank" rel="noopener noreferrer">`).replace(/<a\b(?![^>]*href=["']https?:\/\/)[^>]*>/gi, "").replace(/<\/(strong|b|em|i|u|p|ul|ol|li|a)\s*>/gi, "</$1>");
  const plainPrompt = prompt.replace(/<[^>]*>/g, " ").replace(/&nbsp;/gi, " ").trim();
  const maxWordsRaw = String(formData.get("maxWords") ?? "").trim();
  const maxWords = maxWordsRaw ? Number(maxWordsRaw) : null;
  const required = formData.get("required") === "on";
  const promptId = String(formData.get("promptId") ?? "").trim();
  const trackId = String(formData.get("trackId") ?? "").trim();
  const instructions = String(formData.get("instructions") ?? "").trim();
  if (instructions.length > 2000) return fail("Instructions must be 2,000 characters or fewer.");
  if (!clubId || plainPrompt.length < 8 || plainPrompt.length > 500) return fail("Write a question between 8 and 500 characters.");
  if (maxWords !== null && (!Number.isInteger(maxWords) || maxWords < 1 || maxWords > 2000)) return fail("Word limit must be between 1 and 2,000.");
  const { data: assignment } = await session.supabase.from("club_admins").select("club_id").eq("club_id", clubId).eq("user_id", session.user.id).maybeSingle();
  if (!assignment && !(await isPlatformAdmin(session.supabase, session.user.id))) return fail("You are not assigned to manage this club.");
  if (trackId) {
    const { data: track } = await session.supabase.from("club_recruitment_tracks").select("id").eq("id", trackId).eq("club_id", clubId).maybeSingle();
    if (!track) return fail("Choose a track belonging to this club.");
  }
  const { data: current } = await session.supabase.from("club_application_prompts").select("sort_order").eq("club_id", clubId).order("sort_order", { ascending: false }).limit(1);
  const sortOrder = Number(current?.[0]?.sort_order ?? 0) + 1;
  const values = { prompt, required, max_words: maxWords, instructions: instructions || null, track_id: trackId || null };
  const { error } = promptId
    ? await session.supabase.from("club_application_prompts").update(values).eq("id", promptId).eq("club_id", clubId)
    : await session.supabase.from("club_application_prompts").insert({ club_id: clubId, ...values, sort_order: sortOrder });
  if (error) return fail(error.message);
  revalidatePath("/club/applications/questions");
  revalidatePath("/clubs/[slug]/apply", "page");
  return ok(null);
}

/** Only the assigned club team (or a platform admin) may update a submitted applicant's decision. */
export async function setClubApplicationDecision(_previousState: ActionResult<{ saved: boolean; reviewStatus: string; changed: boolean; emailSent: boolean; emailFailed: boolean }>, formData: FormData): Promise<ActionResult<{ saved: boolean; reviewStatus: string; changed: boolean; emailSent: boolean; emailFailed: boolean }>> {
  const session = await requireUser();
  if ("error" in session) return fail(session.error);
  const applicationId = String(formData.get("applicationId") ?? "").trim();
  const reviewStatus = String(formData.get("reviewStatus") ?? "").trim();
  const allowed = ["applied", "coffee_chat", "interview", "accepted", "waitlisted", "rejected"] as const;
  if (!applicationId || !allowed.includes(reviewStatus as (typeof allowed)[number])) return fail("Choose a valid application decision.");

  const { data: application } = await session.supabase
    .from("club_applications")
    .select("id, club_id, user_id, status, review_status")
    .eq("id", applicationId)
    .eq("status", "submitted")
    .maybeSingle();
  if (!application) return fail("This submitted application could not be found.");
  const { data: assignment } = await session.supabase.from("club_admins").select("club_id").eq("club_id", application.club_id).eq("user_id", session.user.id).maybeSingle();
  if (!assignment && !(await isPlatformAdmin(session.supabase, session.user.id))) return fail("You are not assigned to review this club's applications.");
  const changed = String(application.review_status ?? "applied") !== reviewStatus;
  if (changed && !isEmailConfigured()) return fail("Email notifications are not configured yet. The stage was not changed.");

  const { data: updated, error } = await session.supabase
    .from("club_applications")
    .update({ review_status: reviewStatus, review_status_updated_at: new Date().toISOString(), review_status_updated_by: session.user.id })
    .eq("id", applicationId)
    .eq("status", "submitted")
    .select("review_status")
    .maybeSingle();
  if (error || !updated) return fail("Couldn't update this application. Refresh the page and try again.");

  const emailState = { emailSent: false, emailFailed: false };
  if (changed) {
    const [{ data: applicant }, { data: club }] = await Promise.all([
      session.supabase.from("profiles").select("email, display_name").eq("id", application.user_id).maybeSingle(),
      session.supabase.from("clubs").select("name").eq("id", application.club_id).maybeSingle(),
    ]);
    const clubName = String(club?.name ?? "The club");
    const recipient = String(applicant?.email ?? "").trim();
    if (recipient) {
      const stageLabel = APPLICATION_STAGE_LABELS[reviewStatus as (typeof APPLICATION_STAGES)[number]];
      emailState.emailSent = await sendNotificationEmail(
        recipient,
        `${clubName}: ${stageLabel}`,
        `Hi ${String(applicant?.display_name || "there")},\n\nYour application status for ${clubName} is now: ${stageLabel}.\n\nView your applicant portal: ${process.env.NEXT_PUBLIC_SITE_URL ?? "https://quadclubs.com"}/applications\n\nBest,\n${clubName}`,
      );
      emailState.emailFailed = !emailState.emailSent;
    } else emailState.emailFailed = true;
  }
  revalidatePath("/club/applications");
  revalidatePath("/applications");
  revalidatePath("/tracker");
  refresh();
  return ok({ saved: true, reviewStatus: String(updated.review_status), changed, ...emailState });
}

const APPLICATION_STAGES = ["applied", "coffee_chat", "interview", "accepted", "waitlisted", "rejected"] as const;
const APPLICATION_STAGE_LABELS: Record<(typeof APPLICATION_STAGES)[number], string> = {
  applied: "Application received",
  coffee_chat: "Invite to coffee chat",
  interview: "Invite to interview",
  accepted: "Accept",
  waitlisted: "Waitlist",
  rejected: "Decline",
};

type StageChange = { id: string; reviewStatus: (typeof APPLICATION_STAGES)[number] };
export type StageUpdateResult = {
  previous: StageChange[];
  changedCount: number;
  emailFailedCount: number;
  emailSentCount: number;
};

function parseStageChanges(raw: string): StageChange[] | null {
  try {
    const data = JSON.parse(raw) as unknown;
    if (!Array.isArray(data) || data.length < 1 || data.length > 100) return null;
    const changes: StageChange[] = [];
    const seen = new Set<string>();
    for (const row of data) {
      if (!row || typeof row !== "object") return null;
      const id = String((row as Record<string, unknown>).id ?? "");
      const reviewStatus = String((row as Record<string, unknown>).reviewStatus ?? "");
      if (!/^[\da-f-]{36}$/i.test(id) || seen.has(id) || !APPLICATION_STAGES.includes(reviewStatus as StageChange["reviewStatus"])) return null;
      seen.add(id);
      changes.push({ id, reviewStatus: reviewStatus as StageChange["reviewStatus"] });
    }
    return changes;
  } catch {
    return null;
  }
}

/** Change stages for one or more applications and email every applicant whose stage changed. */
export async function updateClubApplicationStages(_previousState: ActionResult<StageUpdateResult>, formData: FormData): Promise<ActionResult<StageUpdateResult>> {
  const session = await requireUser();
  if ("error" in session) return fail(session.error);
  const changes = parseStageChanges(String(formData.get("changes") ?? ""));
  if (!changes) return fail("Choose at least one application and a valid stage.");
  const ids = changes.map((change) => change.id);
  const { data: applications, error: applicationsError } = await session.supabase
    .from("club_applications")
    .select("id, club_id, user_id, status, review_status")
    .in("id", ids);
  if (applicationsError || !applications || applications.length !== ids.length) return fail("Some applications could not be found or are not available to your account.");
  if (applications.some((app) => app.status !== "submitted")) return fail("Only submitted applications can be updated.");
  const clubIds = [...new Set(applications.map((app) => String(app.club_id)))];
  const { data: assignments } = await session.supabase.from("club_admins").select("club_id").eq("user_id", session.user.id).in("club_id", clubIds);
  const assigned = new Set((assignments ?? []).map((row) => String(row.club_id)));
  if (clubIds.some((id) => !assigned.has(id)) && !(await isPlatformAdmin(session.supabase, session.user.id))) return fail("You are not assigned to review every selected club.");
  const newById = new Map(changes.map((change) => [change.id, change.reviewStatus]));
  const previous: StageChange[] = applications.map((app) => ({ id: String(app.id), reviewStatus: APPLICATION_STAGES.includes(String(app.review_status ?? "applied") as StageChange["reviewStatus"]) ? String(app.review_status ?? "applied") as StageChange["reviewStatus"] : "applied" }));
  const changed = previous.filter((item) => newById.get(item.id) !== item.reviewStatus);
  if (changed.length && !isEmailConfigured()) return fail("Email notifications are not configured yet. The stages were not changed.");
  const changedIds = new Set(changed.map((item) => item.id));
  const byStage = new Map<string, string[]>();
  for (const change of changes) if (changedIds.has(change.id)) byStage.set(change.reviewStatus, [...(byStage.get(change.reviewStatus) ?? []), change.id]);
  for (const [reviewStatus, groupIds] of byStage) {
    const { data: saved, error } = await session.supabase.from("club_applications").update({
      review_status: reviewStatus,
      review_status_updated_at: new Date().toISOString(),
      review_status_updated_by: session.user.id,
    }).in("id", groupIds).eq("status", "submitted").select("id");
    // Keep stage updates working during rollout if the audit columns have not
    // reached the live database yet. Once present, the normal update records
    // both who changed the stage and when.
    const auditColumnsMissing = error?.code === "42703" && /review_status_updated_(at|by)/i.test(error.message);
    const fallback = auditColumnsMissing
      ? await session.supabase.from("club_applications").update({ review_status: reviewStatus }).in("id", groupIds).eq("status", "submitted").select("id")
      : null;
    const finalError = fallback?.error ?? error;
    const finalSaved = fallback ? fallback.data : saved;
    if (finalError || (finalSaved ?? []).length !== groupIds.length) {
      console.error("Club application stage update failed", { code: finalError?.code, message: finalError?.message, requested: groupIds.length, updated: finalSaved?.length ?? 0 });
      return fail("Some stages could not be saved. Refresh the page and try again. If it keeps happening, contact Quad support.");
    }
  }

  let emailSentCount = 0;
  let emailFailedCount = 0;
  if (changed.length) {
    const changedApplications = applications.filter((app) => changedIds.has(String(app.id)));
    const userIds = [...new Set(changedApplications.map((app) => String(app.user_id)))];
    const clubIds = [...new Set(changedApplications.map((app) => String(app.club_id)))];
    const [{ data: applicants }, { data: clubs }] = await Promise.all([
      session.supabase.from("profiles").select("id, email, display_name").in("id", userIds),
      session.supabase.from("clubs").select("id, name").in("id", clubIds),
    ]);
    const applicantById = new Map((applicants ?? []).map((app) => [String(app.id), app]));
    const clubById = new Map((clubs ?? []).map((club) => [String(club.id), String(club.name)]));
    const messages: { to: string; subject: string; text: string }[] = [];
    for (const app of changedApplications) {
      const applicant = applicantById.get(String(app.user_id));
      const stage = newById.get(String(app.id)) ?? "applied";
      if (!applicant?.email) { emailFailedCount += 1; continue; }
      const clubName = clubById.get(String(app.club_id)) ?? "the club";
      const stageLabel = APPLICATION_STAGE_LABELS[stage];
      messages.push({
        to: String(applicant.email),
        subject: `${clubName}: ${stageLabel}`,
        text: `Hi ${String(applicant.display_name || "there")},\n\nYour application status for ${clubName} is now: ${stageLabel}.\n\nView your applicant portal: ${process.env.NEXT_PUBLIC_SITE_URL ?? "https://quadclubs.com"}/applications\n\nBest,\n${clubName}`,
      });
    }
    for (let offset = 0; offset < messages.length; offset += 5) {
      const sent = await Promise.all(messages.slice(offset, offset + 5).map((message) => sendNotificationEmail(message.to, message.subject, message.text)));
      emailSentCount += sent.filter(Boolean).length;
      emailFailedCount += sent.filter((ok) => !ok).length;
    }
  }

  revalidatePath("/club/applications");
  revalidatePath("/applications");
  revalidatePath("/tracker");
  refresh();
  return ok({ previous, changedCount: changed.length, emailSentCount, emailFailedCount });
}

/** Save private notes/rating for the signed-in assigned officer and mark the review complete or open. */
export async function saveClubApplicationReview(formData: FormData): Promise<ActionResult<{ saved: boolean; reviewedAt: string | null }>> {
  const session = await requireUser();
  if ("error" in session) return fail(session.error);
  const applicationId = String(formData.get("applicationId") ?? "");
  const notes = String(formData.get("notes") ?? "").trim();
  const ratingValue = String(formData.get("rating") ?? "").trim();
  const reviewed = formData.get("reviewed") === "true";
  if (!/^[\da-f-]{36}$/i.test(applicationId) || notes.length > 5000) return fail("Check the application review details and try again.");
  const rating = ratingValue ? Number(ratingValue) : null;
  if (rating !== null && (!Number.isInteger(rating) || rating < 1 || rating > 5)) return fail("Choose a rating from 1 to 5.");
  const { data: application } = await session.supabase.from("club_applications").select("id, club_id, status").eq("id", applicationId).maybeSingle();
  if (!application || application.status !== "submitted") return fail("This submitted application could not be found.");
  const { data: assignment } = await session.supabase.from("club_admins").select("club_id").eq("club_id", application.club_id).eq("user_id", session.user.id).maybeSingle();
  if (!assignment && !(await isPlatformAdmin(session.supabase, session.user.id))) return fail("You are not assigned to review this club's applications.");
  const reviewedAt = reviewed ? new Date().toISOString() : null;
  const { error } = await session.supabase.from("club_application_reviews").upsert({
    application_id: applicationId,
    officer_id: session.user.id,
    notes,
    rating,
    reviewed_at: reviewedAt,
    updated_at: new Date().toISOString(),
  }, { onConflict: "application_id,officer_id" });
  if (error) return fail("Couldn't save this private review. Apply the club review migration and try again.");
  revalidatePath("/club/applications");
  refresh();
  return ok({ saved: true, reviewedAt });
}

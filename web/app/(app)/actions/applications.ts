"use server";

import { refresh } from "next/cache";
import { revalidatePath } from "next/cache";
import { fail, ok, requireUser } from "@/lib/actions";
import { env, isEmailConfigured } from "@/lib/env";
import type { ActionResult } from "@/lib/types";

const MAX_RESUME_BYTES = 10 * 1024 * 1024;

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

  const { data: club } = await supabase.from("clubs").select("id").eq("id", clubId).maybeSingle();
  if (!club) return fail("This club is not available for applications yet.");

  const { data: prompts, error: promptsError } = await supabase
    .from("club_application_prompts")
    .select("id, prompt, required, max_words")
    .eq("club_id", clubId)
    .order("sort_order");
  if (promptsError || !prompts?.length) return fail("This club's application questions are not set up yet.");

  const answers = prompts.map((prompt) => ({
    prompt,
    answer: String(formData.get(`answer:${prompt.id}`) ?? "").trim(),
  }));
  for (const { prompt, answer } of answers) {
    const count = answer ? answer.split(/\s+/).length : 0;
    if (intent === "submitted" && prompt.required && !answer) return fail(`Please answer: ${prompt.prompt}`);
    if (prompt.max_words && count > prompt.max_words) return fail(`Keep each answer within ${prompt.max_words} words.`);
  }

  const uploaded = formData.get("resume");
  const resume = uploaded instanceof File && uploaded.size > 0 ? uploaded : null;
  if (resume) {
    if (resume.size > MAX_RESUME_BYTES) return fail("Your PDF must be 10 MB or smaller.");
    if (resume.type && resume.type !== "application/pdf") return fail("Upload your document as a PDF.");
    if (!resume.name.toLowerCase().endsWith(".pdf") || (await resume.slice(0, 5).text()) !== "%PDF-") {
      return fail("That file does not look like a PDF. Please choose a PDF document.");
    }
  }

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
  const answerRows = answers.filter(({ answer }) => answer).map(({ prompt, answer }) => ({
    application_id: applicationId,
    prompt_id: prompt.id,
    answer,
  }));
  if (answerRows.length) {
    const { error } = await supabase.from("club_application_answers").insert(answerRows);
    if (error) return fail(error.message);
  }

  if (resume) {
    const storagePath = `${user.id}/${applicationId}/resume.pdf`;
    const { error: uploadError } = await supabase.storage
      .from("application-resumes")
      .upload(storagePath, resume, { contentType: "application/pdf", upsert: true });
    if (uploadError) return fail(uploadError.message);
    await supabase.from("club_application_files").delete().eq("application_id", applicationId);
    const { error: fileError } = await supabase.from("club_application_files").insert({
      application_id: applicationId,
      storage_path: storagePath,
      file_name: resume.name,
      content_type: "application/pdf",
      size_bytes: resume.size,
    });
    if (fileError) return fail(fileError.message);
  }

  const status = intent;
  const { error: updateError } = await supabase
    .from("club_applications")
    .update({ status })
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
export async function withdrawClubApplication(formData: FormData): Promise<void> {
  const session = await requireUser();
  if ("error" in session) return;
  const applicationId = String(formData.get("applicationId") ?? "").trim();
  if (!applicationId) return;
  const { data: application } = await session.supabase
    .from("club_applications")
    .select("id, club_id, status, review_status")
    .eq("id", applicationId)
    .eq("user_id", session.user.id)
    .maybeSingle();
  if (!application || application.status !== "submitted" || application.review_status !== "applied") return;
  const { data: club } = await session.supabase.from("clubs").select("application_deadline_at").eq("id", application.club_id).maybeSingle();
  const deadline = club?.application_deadline_at
    ? new Date(club.application_deadline_at).getTime()
    : application.club_id === "quad" ? Date.parse("2027-01-02T07:59:59.000Z") : NaN;
  if (!Number.isFinite(deadline) || Date.now() >= deadline) return;
  await session.supabase.from("club_applications").update({ review_status: "withdrawn" }).eq("id", application.id).eq("user_id", session.user.id);
  revalidatePath("/applications");
  revalidatePath("/club/applications");
  refresh();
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
  const instructions = String(formData.get("instructions") ?? "").trim();
  if (instructions.length > 2000) return fail("Instructions must be 2,000 characters or fewer.");
  if (!clubId || plainPrompt.length < 8 || plainPrompt.length > 500) return fail("Write a question between 8 and 500 characters.");
  if (maxWords !== null && (!Number.isInteger(maxWords) || maxWords < 1 || maxWords > 2000)) return fail("Word limit must be between 1 and 2,000.");
  const { data: assignment } = await session.supabase.from("club_admins").select("club_id").eq("club_id", clubId).eq("user_id", session.user.id).maybeSingle();
  const { data: profile } = await session.supabase.from("profiles").select("role").eq("id", session.user.id).maybeSingle();
  if (!assignment && profile?.role !== "admin") return fail("You are not assigned to manage this club.");
  const { data: current } = await session.supabase.from("club_application_prompts").select("sort_order").eq("club_id", clubId).order("sort_order", { ascending: false }).limit(1);
  const sortOrder = Number(current?.[0]?.sort_order ?? 0) + 1;
  const values = { prompt, required, max_words: maxWords, instructions: instructions || null };
  const { error } = promptId
    ? await session.supabase.from("club_application_prompts").update(values).eq("id", promptId).eq("club_id", clubId)
    : await session.supabase.from("club_application_prompts").insert({ club_id: clubId, ...values, sort_order: sortOrder });
  if (error) return fail(error.message);
  revalidatePath("/club/applications/questions");
  revalidatePath("/clubs/[slug]/apply", "page");
  return ok(null);
}

/** Only the assigned club team (or a platform admin) may update a submitted applicant's decision. */
export async function setClubApplicationDecision(_previousState: ActionResult<{ saved: boolean; reviewStatus: string; changed: boolean; emailSent: boolean }>, formData: FormData): Promise<ActionResult<{ saved: boolean; reviewStatus: string; changed: boolean; emailSent: boolean }>> {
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
  const [{ data: assignment }, { data: profile }] = await Promise.all([
    session.supabase.from("club_admins").select("club_id").eq("club_id", application.club_id).eq("user_id", session.user.id).maybeSingle(),
    session.supabase.from("profiles").select("role").eq("id", session.user.id).maybeSingle(),
  ]);
  if (!assignment && profile?.role !== "admin") return fail("You are not assigned to review this club's applications.");

  const { data: updated, error } = await session.supabase
    .from("club_applications")
    .update({ review_status: reviewStatus })
    .eq("id", applicationId)
    .eq("status", "submitted")
    .select("review_status")
    .maybeSingle();
  if (error || !updated) return fail("Couldn't update this application. Refresh the page and try again.");

  const changed = String(application.review_status ?? "applied") !== String(updated.review_status);
  let emailSent = false;
  if (changed && isEmailConfigured()) {
    const [{ data: applicant }, { data: club }] = await Promise.all([
      session.supabase.from("profiles").select("email").eq("id", application.user_id).maybeSingle(),
      session.supabase.from("clubs").select("name").eq("id", application.club_id).maybeSingle(),
    ]);
    if (applicant?.email && club?.name) {
      const stageLabels: Record<string, string> = {
        applied: "Application received",
        coffee_chat: "Coffee chat",
        interview: "Interview",
        accepted: "Accepted",
        waitlisted: "Waitlisted",
        rejected: "Declined",
      };
      const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]!);
      const clubName = String(club.name);
      const stageLabel = stageLabels[String(updated.review_status)] ?? "Updated";
      const portalUrl = `${env.siteUrl}/applications`;
      try {
        const response = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            from: process.env.REMINDER_FROM_EMAIL,
            to: applicant.email,
            subject: `${clubName} application status update`,
            html: `<div style="font-family:system-ui,sans-serif;color:#131B2C;max-width:520px;margin:0 auto"><p style="font-weight:700;font-size:20px">quad</p><h1 style="font-size:22px">Your application has an update</h1><p>${escapeHtml(clubName)} updated your application status to <strong>${escapeHtml(stageLabel)}</strong>.</p><p style="margin:28px 0"><a href="${escapeHtml(portalUrl)}" style="background:#263247;color:#fff;text-decoration:none;padding:12px 18px;border-radius:6px">View your applications</a></p><p style="font-size:13px;color:#646B7A">You received this message because you submitted an application through Quad.</p></div>`,
            text: `${clubName} updated your application status to ${stageLabel}. View your applications: ${portalUrl}`,
          }),
        });
        emailSent = response.ok;
      } catch {
        // The application decision is saved even if the email provider is temporarily unavailable.
      }
    }
  }
  revalidatePath("/club/applications");
  revalidatePath("/applications");
  revalidatePath("/tracker");
  refresh();
  return ok({ saved: true, reviewStatus: String(updated.review_status), changed, emailSent });
}

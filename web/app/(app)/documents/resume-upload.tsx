"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { registerResumeDocument } from "@/app/(app)/actions/recruitment";

export function ResumeUpload() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [message, setMessage] = useState("");
  const [fileName, setFileName] = useState("");
  return <form className="grid gap-3" onSubmit={(event) => {
    event.preventDefault();
    const element = event.currentTarget, form = new FormData(element), file = form.get("file");
    if (!(file instanceof File) || !file.size || file.size > 10 * 1024 * 1024) { setMessage("Choose a PDF or DOCX up to 10 MB."); return; }
    const extension = file.name.toLowerCase().endsWith(".pdf") ? "pdf" : file.name.toLowerCase().endsWith(".docx") ? "docx" : "";
    if (!extension) { setMessage("Choose a PDF or DOCX."); return; }
    start(async () => {
      const db = createClient();
      if (!db) { setMessage("Upload is unavailable."); return; }
      let path: string | null = null;
      let uploaded = false;
      try {
        const { data: { user } } = await db.auth.getUser();
        if (!user) { setMessage("Sign in to upload a resume."); return; }
        path = `${user.id}/${crypto.randomUUID()}.${extension}`;
        const contentType = extension === "pdf" ? "application/pdf" : "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
        const { error } = await db.storage.from("student-documents").upload(path, file, { contentType });
        if (error) { setMessage("Couldn’t upload this resume. Check that it’s a PDF or DOCX under 10 MB, then try again."); return; }
        uploaded = true;
        const registration = new FormData(); registration.set("path", path); registration.set("name", String(form.get("name") || file.name));
        const result = await registerResumeDocument(registration);
        if (!result.ok) {
          await db.storage.from("student-documents").remove([path]);
          setMessage(result.error);
          return;
        }
        element.reset(); setFileName(""); setMessage("Resume saved."); router.refresh();
      } catch {
        if (uploaded && path) {
          try { await db.storage.from("student-documents").remove([path]); } catch { /* Keep the upload error visible if cleanup also fails. */ }
        }
        setMessage("The upload couldn’t finish. Check your connection and try again.");
      }
    });
  }}>
    <label className="grid gap-1 text-[14px]">Version name<input name="name" maxLength={100} placeholder="e.g. Consulting resume" className="h-10 rounded-sm border border-rule px-3" /></label>
    <div className="grid gap-1 text-[14px]">
      <span>PDF or DOCX, up to 10 MB</span>
      <div className="flex flex-wrap items-center gap-3">
        <label className={`inline-flex h-10 cursor-pointer items-center rounded-sm bg-blue-700 px-4 text-[14px] font-semibold text-white hover:bg-blue-800 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-blue-700 ${pending ? "pointer-events-none opacity-60" : ""}`}>
          Choose file
          <input
            name="file"
            type="file"
            required
            disabled={pending}
            accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            className="sr-only"
            onChange={(event) => setFileName(event.currentTarget.files?.[0]?.name ?? "")}
          />
        </label>
        <span className="min-w-0 break-all text-[14px] text-ink-2" aria-live="polite">{fileName || "No file chosen"}</span>
      </div>
    </div>
    <button disabled={pending} className="h-10 justify-self-start rounded-sm bg-blue-700 px-4 text-[14px] font-semibold text-white disabled:opacity-60">{pending ? "Uploading…" : "Upload resume"}</button>
    {message && <p role="status" className="text-[14px] text-ink-2">{message}</p>}
  </form>;
}

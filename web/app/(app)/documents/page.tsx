import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PageContainer, PageHeader } from "@/components/quad/PageHeader";
import { ActionPanel } from "@/components/applications/ActionPanel";
import { manageResumeDocument } from "@/app/(app)/actions/recruitment";
import { ResumeUpload } from "./resume-upload";

export const metadata: Metadata = { title: "Documents" };

export default async function DocumentsPage() {
  const db = await createClient();
  if (!db) redirect("/login?next=%2Fdocuments");
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/login?next=%2Fdocuments");
  const { data: documents, error } = await db.from("student_resume_documents").select("id, name, storage_path, is_default, created_at").eq("user_id", user.id).order("created_at", { ascending: false });
  const items = await Promise.all((documents ?? []).map(async (doc) => {
    try {
      const { data } = await db.storage.from("student-documents").createSignedUrl(String(doc.storage_path), 3600);
      return { id: String(doc.id), name: String(doc.name), isDefault: Boolean(doc.is_default), url: data?.signedUrl ?? null };
    } catch {
      return { id: String(doc.id), name: String(doc.name), isDefault: Boolean(doc.is_default), url: null };
    }
  }));
  return <PageContainer className="max-w-3xl"><PageHeader title="Documents" meta="Keep resume versions ready for your next application." />
    <div className="mt-6 rounded-md border border-rule bg-surface p-5"><h2 className="h3">Upload a resume</h2><div className="mt-3"><ResumeUpload /></div></div>
    <section className="mt-8"><h2 className="h2">Saved resumes</h2>{error && <p role="alert" className="mt-3 text-red-800">Documents couldn’t be loaded. Please try again.</p>}
      <div className="mt-4 grid gap-3">{items.length ? items.map((doc) => <article key={doc.id} className="rounded-md border border-rule bg-surface p-5"><h3 className="h3">{doc.name}</h3>{doc.isDefault && <p className="meta mt-1 text-ink-3">Default resume</p>}
        {doc.url && <a href={doc.url} target="_blank" rel="noreferrer" className="mt-2 inline-block text-[14px] text-blue-700 underline">Open resume</a>}
        <div className="mt-3 flex flex-wrap gap-4">{!doc.isDefault && <ActionPanel action={manageResumeDocument} submitLabel="Set as default"><input type="hidden" name="id" value={doc.id} /><input type="hidden" name="intent" value="default" /></ActionPanel>}
          <ActionPanel action={manageResumeDocument} submitLabel="Remove resume" success="Resume removed."><input type="hidden" name="id" value={doc.id} /><input type="hidden" name="intent" value="delete" /></ActionPanel></div>
      </article>) : !error && <p className="text-ink-3">No resumes saved yet.</p>}</div>
    </section>
  </PageContainer>;
}

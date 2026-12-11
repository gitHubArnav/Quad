import { Suspense } from "react";
import { PageContainer, PageHeader } from "@/components/quad/PageHeader";
import { Skeleton } from "@/components/ui/Bits";
import { adminFeedback } from "@/lib/data/admin";
import { formatLongDate } from "@/lib/dates";

async function Data() {
  const rows = await adminFeedback();
  if (!rows.length) return <p className="ledger px-4 py-4 text-[14px] text-ink-3">No feedback yet.</p>;
  return (
    <ul className="ledger">
      {rows.map((r) => (
        <li key={r.id} className="px-4 py-4">
          <p className="meta text-ink-3">
            {r.type} · {r.profiles?.email ?? "Deleted user"} · {formatLongDate(r.created_at)}
            {r.page ? ` · ${r.page}` : ""}
          </p>
          <p className="prose-quad mt-1 whitespace-pre-line text-[14px] leading-5 text-ink-2">{r.message}</p>
        </li>
      ))}
    </ul>
  );
}

export default function AdminFeedbackPage() {
  return (
    <PageContainer>
      <PageHeader title="Feedback" />
      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <Data />
      </Suspense>
    </PageContainer>
  );
}

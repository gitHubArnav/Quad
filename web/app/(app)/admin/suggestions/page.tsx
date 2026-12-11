import { Suspense } from "react";
import { PageContainer } from "@/components/quad/PageHeader";
import { Skeleton } from "@/components/ui/Bits";
import { adminSuggestions } from "@/lib/data/admin";
import { SuggestionsView } from "./suggestions-view";

async function Data({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const status = sp.status === "done" || sp.status === "dismissed" ? sp.status : "open";
  const rows = await adminSuggestions(status);
  return (
    <SuggestionsView
      status={status}
      rows={rows.map((r) => ({
        id: r.id,
        clubId: r.clubs?.id ?? r.club_id,
        clubName: r.clubs?.name ?? "Club",
        submitter: r.profiles?.email ?? "Deleted user",
        field: r.field,
        details: r.details,
        sourceUrl: r.source_url,
        createdAt: r.created_at,
      }))}
    />
  );
}

export default function AdminSuggestionsPage({ searchParams }: PageProps<"/admin/suggestions">) {
  return (
    <PageContainer>
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <Data searchParams={searchParams} />
      </Suspense>
    </PageContainer>
  );
}

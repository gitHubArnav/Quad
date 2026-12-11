import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageContainer } from "@/components/quad/PageHeader";
import { Skeleton } from "@/components/ui/Bits";
import { adminClub, adminSuggestions } from "@/lib/data/admin";
import { getMajorsList } from "@/lib/data/clubs";
import { MAJORS } from "@/lib/taxonomy";
import { ClubEditor } from "./club-editor";

async function Data({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { id } = await params;
  const sp = await searchParams;
  const majors = [...new Set([...(await getMajorsList()), ...MAJORS.map((m) => m.name)])].filter((m) => m !== "Undeclared").sort();
  if (id === "new") return <ClubEditor data={null} majors={majors} suggestion={null} />;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const data = await adminClub(id);
  if (!data) notFound();
  const sid = typeof sp.suggestion === "string" ? sp.suggestion : null;
  const suggestion = sid ? ((await adminSuggestions("open")).find((s) => s.id === sid) ?? null) : null;
  return <ClubEditor data={data} majors={majors} suggestion={suggestion ? { field: suggestion.field, details: suggestion.details, sourceUrl: suggestion.source_url } : null} />;
}

export default function AdminClubPage({ params, searchParams }: PageProps<"/admin/clubs/[id]">) {
  return (
    <PageContainer>
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <Data params={params} searchParams={searchParams} />
      </Suspense>
    </PageContainer>
  );
}

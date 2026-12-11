import { Suspense } from "react";
import { PageContainer } from "@/components/quad/PageHeader";
import { Skeleton } from "@/components/ui/Bits";
import { adminClubsOverview } from "@/lib/data/admin";
import { AdminClubsTable } from "./clubs-table";

async function Data() {
  const data = await adminClubsOverview();
  if (!data) return <p className="text-[14px] text-ink-3">Not configured on this server.</p>;
  return (
    <AdminClubsTable
      rows={data.clubs.map((c) => ({
        id: c.club.id,
        name: c.club.name,
        slug: c.club.slug,
        category: c.club.category,
        selectivity: c.club.selectivity,
        soleVerified: c.club.soleVerified,
        completeness: c.completeness,
        cycles: c.cycles,
        events: c.events,
        updatedAt: c.club.updatedAt,
      }))}
    />
  );
}

export default function AdminClubsPage() {
  return (
    <PageContainer>
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <Data />
      </Suspense>
    </PageContainer>
  );
}

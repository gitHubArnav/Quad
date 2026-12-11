import Link from "next/link";
import { Suspense } from "react";
import { PageContainer, PageHeader } from "@/components/quad/PageHeader";
import { Skeleton } from "@/components/ui/Bits";
import { adminClubsOverview } from "@/lib/data/admin";
import { currentTime } from "@/lib/dates";

async function Overview() {
  const data = await adminClubsOverview();
  if (!data) return <p className="text-[14px] text-ink-3">Not configured on this server.</p>;
  const now = currentTime();
  const missing = data.clubs.filter((c) => c.cycles.some((cy) => (!cy.deadlineAt || !cy.opensAt) && (cy.year >= new Date().getFullYear())) || false);
  const upcomingMissing = missing.filter((c) => c.cycles.some((cy) => !cy.deadlineAt || new Date(cy.deadlineAt).getTime() > now));
  const complete = data.clubs.filter((c) => c.completeness >= 80).length;
  return (
    <>
      <div className="mb-8 flex h-[72px] overflow-x-auto rounded-md border border-rule bg-surface">
        {[
          ["CLUBS", data.clubs.length],
          ["PROFILES COMPLETE", complete],
          ["OPEN SUGGESTIONS", data.openSuggestions],
          ["USERS", data.users],
        ].map(([l, v], i) => (
          <div key={String(l)} className={`flex min-w-[150px] flex-1 flex-col justify-center px-4 ${i ? "border-l border-rule" : ""}`}>
            <span className="eyebrow text-ink-3">{l}</span>
            <span className="display-s tnum">{v}</span>
          </div>
        ))}
      </div>
      <h2 className="h2 mb-3">Needs attention</h2>
      <div className="ledger">
        {data.openSuggestions > 0 && (
          <Link href="/admin/suggestions" className="flex h-12 items-center justify-between px-4 text-[14px] hover:bg-surface-hover">
            <span className="font-medium">{data.openSuggestions} open suggestions</span>
            <span className="text-blue-700">Review</span>
          </Link>
        )}
        {upcomingMissing.map((c) => (
          <Link key={c.club.id} href={`/admin/clubs/${c.club.id}`} className="flex h-12 items-center justify-between px-4 text-[14px] hover:bg-surface-hover">
            <span className="font-medium">{c.club.name}</span>
            <span className="meta text-ink-3">Upcoming cycle missing dates</span>
          </Link>
        ))}
        {data.openSuggestions === 0 && upcomingMissing.length === 0 && <p className="px-4 py-4 text-[14px] text-ink-3">Nothing needs attention.</p>}
      </div>
      <div className="mt-6 flex gap-4 text-[14px] font-medium">
        <Link href="/admin/clubs" className="text-blue-700 hover:underline">
          Clubs
        </Link>
        <Link href="/admin/suggestions" className="text-blue-700 hover:underline">
          Suggestions
        </Link>
        <Link href="/admin/feedback" className="text-blue-700 hover:underline">
          Feedback
        </Link>
      </div>
    </>
  );
}

export default function AdminPage() {
  return (
    <PageContainer>
      <PageHeader title="Admin" />
      <Suspense fallback={<Skeleton className="h-[72px] w-full" />}>
        <Overview />
      </Suspense>
    </PageContainer>
  );
}

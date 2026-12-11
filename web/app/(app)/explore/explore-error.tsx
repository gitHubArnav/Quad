"use client";
import { useRouter } from "next/navigation";
import { ErrorState } from "@/components/ui/States";
import { PageHeader } from "@/components/quad/PageHeader";

export function ExploreError({ notConfigured }: { notConfigured: boolean }) {
  const router = useRouter();
  return (
    <div className="mx-auto max-w-[1120px] px-4 pt-8 md:px-6 lg:px-8 xl:px-10">
      <PageHeader title="Explore" />
      {notConfigured ? (
        <p className="text-[14px] text-ink-3">The club database isn&apos;t configured on this server.</p>
      ) : (
        <ErrorState thing="clubs" onRetry={() => router.refresh()} />
      )}
    </div>
  );
}

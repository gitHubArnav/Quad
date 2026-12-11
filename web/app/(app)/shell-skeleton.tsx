import { Skeleton } from "@/components/ui/Bits";

/** Static shell placeholder while the session resolves. Mirrors the sidebar + header. */
export function ShellSkeleton() {
  return (
    <div className="min-h-dvh md:pl-16 lg:pl-[232px] xl:pl-[248px]" aria-busy="true">
      <div className="fixed inset-y-0 left-0 hidden w-16 border-r border-rule bg-surface-sunken p-3 md:block lg:w-[232px] xl:w-[248px]">
        <Skeleton className="h-6 w-24" />
        <Skeleton className="mt-6 h-[34px] w-full" />
        <div className="mt-4 grid gap-2">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-[34px] w-full" />
          ))}
        </div>
      </div>
      <div className="px-4 pt-[88px] md:px-6 lg:px-8 xl:px-10">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="mt-6 h-64 w-full max-w-[1120px]" />
      </div>
    </div>
  );
}

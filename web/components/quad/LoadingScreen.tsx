import { QuadLockup } from "@/components/brand/QuadMark";
import { Spinner } from "@/components/ui/Button";

export function LoadingScreen({ label = "Loading Quad…" }: { label?: string }) {
  return (
    <div role="status" aria-live="polite" aria-busy="true" className="flex min-h-[55vh] flex-col items-center justify-center text-center">
      <QuadLockup mark={40} className="text-ink" />
      <div className="mt-6 flex items-center gap-2 text-ink-3">
        <Spinner className="text-ink-3" />
        <span className="text-[14px]">{label}</span>
      </div>
    </div>
  );
}

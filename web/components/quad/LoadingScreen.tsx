import { QuadLockup } from "@/components/brand/QuadMark";
import { Spinner } from "@/components/ui/Button";

export function LoadingScreen({ label = "Loading Quad…" }: { label?: string }) {
  return (
    <div role="status" aria-live="polite" aria-busy="true" className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-paper px-4 text-center">
      <QuadLockup mark={64} className="text-ink" />
      <div className="mt-3 flex items-center gap-3 text-ink-3">
        <Spinner className="h-5 w-5 text-ink-3" />
        <span className="text-lg">{label}</span>
      </div>
    </div>
  );
}

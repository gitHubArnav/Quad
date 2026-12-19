import { QuadLockup } from "@/components/brand/QuadMark";

export function LoadingScreen({ label = "Loading Quad…" }: { label?: string }) {
  return (
    <div role="status" aria-live="polite" aria-busy="true" className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-paper px-4 text-center">
      <QuadLockup mark={64} className="text-ink" />
      <div className="mt-3 flex items-center gap-1 text-ink-3">
        <span className="text-lg">{label.replace(/(?:…|\.\.\.)$/, "")}</span>
        <span className="quad-loading-dots" aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
      </div>
    </div>
  );
}

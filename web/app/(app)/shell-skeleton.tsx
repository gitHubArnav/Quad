import { LoadingScreen } from "@/components/quad/LoadingScreen";

/** Static shell placeholder while the session resolves. Mirrors the sidebar + header. */
export function ShellSkeleton() {
  return (
    <main className="min-h-full px-4"><LoadingScreen label="Loading Quad…" /></main>
  );
}

import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getViewer } from "@/lib/data/user";

async function Guard({ children }: { children: React.ReactNode }) {
  const viewer = await getViewer();
  if (viewer?.profile?.role !== "admin") notFound();
  return <>{children}</>;
}

/** Admin console: non-admins get the 404 (RLS blocks their writes too). */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={null}>
      <Guard>{children}</Guard>
    </Suspense>
  );
}

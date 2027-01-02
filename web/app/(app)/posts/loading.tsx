import { PageContainer } from "@/components/quad/PageHeader";

export default function PostsLoading() {
  return <PageContainer><div className="mx-auto max-w-2xl animate-pulse" aria-label="Loading updates"><div className="mb-6 h-10 w-40 rounded-sm bg-surface-sunken" /><div className="grid gap-4">{[0, 1, 2].map((item) => <div key={item} className="h-56 rounded-md border border-rule bg-surface" />)}</div></div></PageContainer>;
}

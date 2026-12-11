"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { setSuggestionStatus } from "@/app/(app)/actions/admin";
import { PageHeader } from "@/components/quad/PageHeader";
import { Button, buttonClass } from "@/components/ui/Button";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { useToast } from "@/components/ui/Toast";
import { formatLongDate } from "@/lib/dates";

type Row = { id: string; clubId: string; clubName: string; submitter: string; field: string; details: string; sourceUrl: string | null; createdAt: string };

export function SuggestionsView({ status, rows }: { status: string; rows: Row[] }) {
  const router = useRouter();
  const toast = useToast();
  const set = async (id: string, s: "done" | "dismissed") => {
    const res = await setSuggestionStatus(id, s);
    if (!res.ok) toast({ message: res.error, tone: "error" });
  };
  return (
    <>
      <PageHeader
        title="Suggestions"
        actions={
          <SegmentedControl
            label="Status"
            value={status}
            onChange={(v) => router.replace(`/admin/suggestions?status=${v}`)}
            options={[
              { value: "open", label: "Open" },
              { value: "done", label: "Done" },
              { value: "dismissed", label: "Dismissed" },
            ]}
          />
        }
      />
      {rows.length === 0 ? (
        <p className="ledger px-4 py-4 text-[14px] text-ink-3">No suggestions here.</p>
      ) : (
        <ul className="ledger">
          {rows.map((r) => (
            <li key={r.id} className="px-4 py-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p>
                  <span className="font-bold text-ink">{r.clubName}</span>
                  <span className="meta ml-2 text-ink-3">{r.field}</span>
                </p>
                <span className="meta text-ink-3">
                  {r.submitter} · {formatLongDate(r.createdAt)}
                </span>
              </div>
              <p className="prose-quad mt-2 whitespace-pre-line text-[14px] leading-5 text-ink-2">{r.details}</p>
              {r.sourceUrl && (
                <a href={r.sourceUrl} target="_blank" rel="noreferrer" className="meta mt-1 block truncate text-blue-700 hover:underline">
                  {r.sourceUrl}
                </a>
              )}
              {status === "open" && (
                <div className="mt-3 flex gap-2">
                  <Link href={`/admin/clubs/${r.clubId}?suggestion=${r.id}`} className={buttonClass("secondary", "sm")}>
                    Apply
                  </Link>
                  <Button size="sm" variant="ghost" onClick={() => set(r.id, "done")}>
                    Mark done
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => set(r.id, "dismissed")}>
                    Dismiss
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

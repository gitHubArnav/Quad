"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { RecruitmentStatusBadge } from "@/components/quad/ClubBits";
import { PageHeader } from "@/components/quad/PageHeader";
import { buttonClass } from "@/components/ui/Button";
import { ProgressBar } from "@/components/ui/Bits";
import { Chip } from "@/components/ui/Chip";
import { Input, Select } from "@/components/ui/Field";
import { useNow } from "@/components/ui/useNow";
import { relativeTime } from "@/lib/dates";
import { QUAD_CATEGORIES } from "@/lib/taxonomy";
import type { CycleSummary, Selectivity } from "@/lib/types";

type Row = { id: string; name: string; slug: string; category: string; selectivity: Selectivity; soleVerified: boolean; completeness: number; cycles: CycleSummary[]; events: number; updatedAt: string };

export function AdminClubsTable({ rows }: { rows: Row[] }) {
  const router = useRouter();
  const now = useNow();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [low, setLow] = useState(false);
  const [unverified, setUnverified] = useState(false);
  const shown = useMemo(
    () =>
      rows.filter(
        (r) => (!q || r.name.toLowerCase().includes(q.toLowerCase())) && (!cat || r.category === cat) && (!low || r.completeness < 50) && (!unverified || !r.soleVerified),
      ),
    [rows, q, cat, low, unverified],
  );
  return (
    <>
      <PageHeader
        title="Clubs"
        meta={`${shown.length} of ${rows.length}`}
        actions={
          <Link href="/admin/clubs/new" className={buttonClass("primary", "sm")}>
            Add club
          </Link>
        }
      />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor="admin-q">
          Search clubs
        </label>
        <Input id="admin-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search clubs" className="max-w-[320px]" />
        <label className="sr-only" htmlFor="admin-cat">
          Category
        </label>
        <Select id="admin-cat" value={cat} onChange={(e) => setCat(e.target.value)} className="w-[200px]">
          <option value="">All categories</option>
          {QUAD_CATEGORIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </Select>
        <Chip selected={low} onClick={() => setLow(!low)}>
          Under 50% complete
        </Chip>
        <Chip selected={unverified} onClick={() => setUnverified(!unverified)}>
          Not in SOLE
        </Chip>
      </div>
      <div className="ledger overflow-x-auto">
        <table className="w-full min-w-[760px] text-[14px]">
          <thead className="bg-surface-sunken">
            <tr className="h-10 text-left">
              {["Club", "Category", "Completeness", "Recruitment", "Events", "Updated"].map((h) => (
                <th key={h} scope="col" className="eyebrow px-3 text-ink-3">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.id} onClick={() => router.push(`/admin/clubs/${r.id}`)} className="h-12 cursor-pointer border-t border-rule hover:bg-surface-hover">
                <td className="px-3">
                  <Link href={`/admin/clubs/${r.id}`} className="font-bold text-ink hover:underline" onClick={(e) => e.stopPropagation()}>
                    {r.name}
                  </Link>
                </td>
                <td className="px-3 text-ink-2">{r.category}</td>
                <td className="px-3">
                  <span className="flex items-center gap-2">
                    <ProgressBar value={r.completeness} label={`${r.name} completeness`} className="w-20" />
                    <span className="meta text-ink-3">{r.completeness}%</span>
                  </span>
                </td>
                <td className="px-3">
                  <RecruitmentStatusBadge selectivity={r.selectivity} cycles={r.cycles} />
                </td>
                <td className="meta px-3 text-ink-2">{r.events}</td>
                <td className="meta px-3 text-ink-3">{now ? relativeTime(r.updatedAt, now) : ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

import { CheckCircle2, FileText, type LucideIcon } from "lucide-react";

function OverviewItem({ icon: Icon, label, value, detail }: { icon: LucideIcon; label: string; value: number; detail: string }) {
  return (
    <div className="flex items-center justify-center gap-4 border-b border-rule p-5 last:border-b-0 sm:border-b-0 sm:border-r sm:last:border-r-0">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-sm bg-surface-sunken text-blue-700">
        <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
      </span>
      <div>
        <p className="meta text-ink-3">{label}</p>
        <p className="text-[23px] font-semibold leading-7 text-ink">{value}</p>
        <p className="meta text-ink-3">{detail}</p>
      </div>
    </div>
  );
}

export function ApplicationOverview({ drafts, submitted }: { drafts: number; submitted: number }) {
  return (
    <section aria-label="Application overview" className="application-overview grid overflow-hidden rounded-md border border-rule bg-surface sm:grid-cols-2">
      <OverviewItem icon={FileText} label="In progress" value={drafts} detail="Drafts you can continue" />
      <OverviewItem icon={CheckCircle2} label="Submitted" value={submitted} detail="Applications sent to clubs" />
    </section>
  );
}

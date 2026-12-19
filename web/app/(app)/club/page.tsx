import Link from "next/link";
import { ClipboardList, FileQuestion } from "lucide-react";

export const metadata = { title: "Club dashboard" };

export default function ClubDashboardPage() {
  return (
    <section className="mx-auto max-w-5xl px-4 py-8 md:px-8">
      <p className="eyebrow">CLUB PORTAL</p>
      <h1 className="h1 mt-2">Club dashboard</h1>
      <p className="mt-2 text-ink-3">Manage your club’s recruitment workspace.</p>
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <Link href="/club/applications" className="rounded-md border border-rule bg-surface p-5">
          <ClipboardList size={22} className="text-ink-2" aria-hidden="true" />
          <h2 className="h3 mt-3">Applications</h2>
          <p className="mt-1 text-[14px] text-ink-3">Review submissions, update decisions, and export applicant sheets.</p>
        </Link>
        <Link href="/club/applications" className="rounded-md border border-rule bg-surface p-5">
          <FileQuestion size={22} className="text-ink-2" aria-hidden="true" />
          <h2 className="h3 mt-3">Application questions</h2>
          <p className="mt-1 text-[14px] text-ink-3">Choose your club under Applications to manage its questions.</p>
        </Link>
      </div>
    </section>
  );
}

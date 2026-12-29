import type { ReactNode } from "react";

export function LegalDocument({ title, children, lastUpdated }: { title: string; children: ReactNode; lastUpdated?: string }) {
  return (
    <article className="mx-auto w-full max-w-[820px] px-4 pb-16 pt-10 md:px-8 md:pt-14">
      <h1 className="display-m" tabIndex={-1}>{title}</h1>
      <div className="mt-3 text-[14px] leading-6 text-ink-3">
        <p>Effective date: 01/01/2027</p>
        {lastUpdated && <p>Last updated: {lastUpdated}</p>}
      </div>
      <div className="legal-copy mt-8 space-y-8 text-[15px] leading-7 text-ink-2">{children}</div>
    </article>
  );
}

export function LegalSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="h2 mb-2 text-ink">{title}</h2>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

export function LegalList({ children }: { children: ReactNode }) {
  return <ul className="list-disc space-y-1 pl-6 marker:text-ink-3">{children}</ul>;
}

export function LegalTable({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-sm border border-rule">
      <table className="w-full min-w-[560px] border-collapse text-left text-[14px] leading-6">{children}</table>
    </div>
  );
}

import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Title (display-m) left, page actions right; optional one-line meta (Part 6.6). */
export function PageHeader({ title, meta, actions, className }: { title: ReactNode; meta?: ReactNode; actions?: ReactNode; className?: string }) {
  return (
    <div className={cn("mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3", className)}>
      <div className="min-w-0">
        <h1 tabIndex={-1} className="display-m text-ink outline-none">
          {title}
        </h1>
        {meta && <div className="meta mt-1 text-ink-3">{meta}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function PageContainer({ children, wide = false, className }: { children: ReactNode; wide?: boolean; className?: string }) {
  return <div className={cn("mx-auto w-full px-4 pb-16 pt-8 md:px-6 lg:px-8 xl:px-10", wide ? "max-w-none" : "max-w-[1120px]", className)}>{children}</div>;
}

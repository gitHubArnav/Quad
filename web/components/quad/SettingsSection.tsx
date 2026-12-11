import type { ReactNode } from "react";

/** Ruled group: 200px label column on desktop, controls right; stacked on mobile (Part 8.11). */
export function SettingsSection({ id, title, children, footer }: { id?: string; title: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <section id={id} aria-labelledby={id ? `${id}-title` : undefined} className="scroll-mt-20 border-t border-rule py-8 md:grid md:grid-cols-[200px_minmax(0,1fr)] md:gap-8">
      <h2 id={id ? `${id}-title` : undefined} className="h2 mb-4 md:mb-0">
        {title}
      </h2>
      <div className="min-w-0">
        {children}
        {footer && <div className="mt-5 flex items-center gap-3">{footer}</div>}
      </div>
    </section>
  );
}

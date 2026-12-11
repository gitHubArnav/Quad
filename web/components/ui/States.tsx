"use client";
import { AlertCircle, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Button } from "./Button";

/** Centered within its container, max 360px. 40px tile with a 20px icon; no illustrations. */
export function EmptyState({
  icon: Icon,
  title,
  line,
  actions,
  className,
  children,
}: {
  icon: LucideIcon;
  title: string;
  line?: string;
  actions?: ReactNode;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <div className={cn("mx-auto flex max-w-[360px] flex-col items-center px-4 py-10 text-center", className)}>
      <span className="mb-4 inline-flex size-10 items-center justify-center rounded-md bg-surface-sunken text-ink-3">
        <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
      </span>
      <h2 className="display-s text-ink">{title}</h2>
      {line && <p className="mt-1.5 text-[14px] leading-5 text-ink-3">{line}</p>}
      {children}
      {actions && <div className="mt-5 flex flex-wrap items-center justify-center gap-2">{actions}</div>}
    </div>
  );
}

export function ErrorState({ thing, onRetry, className }: { thing: string; onRetry?: () => void; className?: string }) {
  return (
    <div role="alert" className={cn("mx-auto flex max-w-[360px] flex-col items-center px-4 py-10 text-center", className)}>
      <span className="mb-4 inline-flex size-10 items-center justify-center rounded-md bg-surface-sunken text-danger-700">
        <AlertCircle size={20} strokeWidth={1.75} aria-hidden="true" />
      </span>
      <h2 className="display-s text-ink">Couldn&apos;t load {thing}</h2>
      {onRetry && (
        <div className="mt-5">
          <Button variant="secondary" onClick={onRetry}>
            Try again
          </Button>
        </div>
      )}
    </div>
  );
}

"use client";

import { cn } from "@/lib/cn";

export type ApplicationPromptProgress = { id: string; required: boolean; maxWords?: number | null };

export function countRequiredAnswers(prompts: ApplicationPromptProgress[], answers: Record<string, string>) {
  const required = prompts.filter((prompt) => prompt.required);
  const completed = required.filter((prompt) => {
    const answer = answers[prompt.id]?.trim() ?? "";
    const withinWordLimit = !prompt.maxWords || answer.split(/\s+/).filter(Boolean).length <= prompt.maxWords;
    return Boolean(answer) && withinWordLimit;
  }).length;
  return { required: required.length, completed };
}

export function ApplicationProgress({ required, completed, submitted = false, className }: { required: number; completed: number; submitted?: boolean; className?: string }) {
  const total = Math.max(0, required);
  const done = submitted ? total : Math.max(0, Math.min(total, completed));
  const remaining = total - done;
  const percent = total === 0 || submitted ? 100 : Math.round((done / total) * 100);
  const detail = submitted
    ? "Submitted · application complete"
    : total === 0
      ? "No required questions"
      : remaining === 0
        ? "All required answers complete"
        : `${remaining} required ${remaining === 1 ? "answer" : "answers"} remaining`;

  return (
    <section aria-label="Application completion" className={cn("rounded-md border border-rule bg-surface p-4", className)}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-[14px] font-semibold text-ink">Application completion</h2>
        <span className="tnum text-[17px] font-semibold text-ink">{percent}%</span>
      </div>
      <div
        role="progressbar"
        aria-label="Required answers complete"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="mt-3 h-2 overflow-hidden rounded-full bg-surface-sunken"
      >
        <div className="h-full rounded-full bg-ink transition-[width] duration-300 ease-quad" style={{ width: `${percent}%` }} />
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[12px] leading-4 text-ink-3">
        <span>{total === 0 ? detail : `${done} of ${total} required ${total === 1 ? "answer" : "answers"} complete`}</span>
        {total > 0 && <span>{detail}</span>}
      </div>
    </section>
  );
}

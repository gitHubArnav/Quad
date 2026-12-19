"use client";
import { AlertCircle, ChevronDown } from "lucide-react";
import {
  forwardRef,
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { cn } from "@/lib/cn";
import { useState } from "react";

export const controlClass = (error?: boolean) =>
  cn(
    "w-full rounded-sm border bg-surface px-3 text-[15px] text-ink transition-colors duration-[var(--dur-fast)]",
    "hover:border-ink-3 focus:border-blue-600 focus-visible:outline-2 focus-visible:outline-blue-500 focus-visible:outline-offset-2",
    "disabled:opacity-45 disabled:cursor-not-allowed",
    error ? "border-danger-700" : "border-rule-strong",
  );

export function FieldError({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p id={id} className="mt-1.5 flex items-center gap-1 text-[14px] leading-5 text-danger-700">
      <AlertCircle size={14} strokeWidth={1.75} aria-hidden="true" />
      {children}
    </p>
  );
}

/** Label above the control (6px gap), optional error linked via aria-describedby. */
export function Field({
  label,
  error,
  hint,
  children,
  className,
  htmlFor,
}: {
  label: ReactNode;
  error?: string | null;
  hint?: ReactNode;
  children: (ids: { id: string; describedBy?: string }) => ReactNode;
  className?: string;
  htmlFor?: string;
}) {
  const auto = useId();
  const id = htmlFor ?? auto;
  const errId = `${id}-error`;
  return (
    <div className={className}>
      <label htmlFor={id} className="label mb-1.5 block text-ink-2">
        {label}
      </label>
      {children({ id, describedBy: error ? errId : undefined })}
      {hint && !error && <p className="meta mt-1.5 text-ink-3">{hint}</p>}
      {error && <FieldError id={errId}>{error}</FieldError>}
    </div>
  );
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }>(function Input(
  { className, invalid, ...rest },
  ref,
) {
  return <input ref={ref} aria-invalid={invalid || undefined} className={cn(controlClass(invalid), "h-10", className)} {...rest} />;
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }>(
  function Textarea({ className, invalid, ...rest }, ref) {
    return (
      <textarea
        ref={ref}
        aria-invalid={invalid || undefined}
        className={cn(controlClass(invalid), "min-h-[88px] resize-y py-2 leading-[23px]", className)}
        {...rest}
      />
    );
  },
);

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean }>(function Select(
  { className, invalid, children, ...rest },
  ref,
) {
  return (
    <span className={cn("relative block", className)}>
      <select ref={ref} aria-invalid={invalid || undefined} className={cn(controlClass(invalid), "h-10 appearance-none pr-9")} {...rest}>
        {children}
      </select>
      <ChevronDown size={16} strokeWidth={1.75} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-ink-3" aria-hidden="true" />
    </span>
  );
});

/** Accessible switch (button role="switch"). */
export function Toggle({
  checked,
  onChange,
  label,
  disabled,
  id,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  disabled?: boolean;
  id?: string;
}) {
  const [pulse, setPulse] = useState(false);
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => {
        setPulse(true);
        onChange(!checked);
      }}
      className={cn(
        "relative inline-flex h-5 w-9 shrink-0 items-center rounded-[999px] border transition-colors duration-[var(--dur-base)]",
        checked ? "border-ink bg-ink" : "border-rule-strong bg-surface-sunken",
        "disabled:opacity-45",
      )}
    >
      <span
        aria-hidden="true"
        onAnimationEnd={() => setPulse(false)}
        className={cn(
          "inline-block size-3.5 rounded-[999px] bg-surface shadow-[0_1px_2px_rgba(19,27,44,.2)] transition-transform duration-[var(--dur-base)]",
          checked ? "translate-x-[18px]" : "translate-x-[2px]",
          pulse && "toggle-squash",
        )}
      />
    </button>
  );
}

export function Checkbox({ checked, onChange, label, className }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; className?: string }) {
  return (
    <label className={cn("inline-flex cursor-pointer items-center gap-2 text-[14px] text-ink-2", className)}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="size-4 accent-[var(--blue-600)]" />
      {label}
    </label>
  );
}

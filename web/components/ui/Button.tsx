"use client";
import Link from "next/link";
import { forwardRef, useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "danger-ghost" | "link";
export type ButtonSize = "sm" | "md" | "lg";

const variants: Record<ButtonVariant, string> = {
  primary: "bg-blue-600 text-white shadow-primary hover:bg-blue-700 active:bg-blue-900",
  secondary: "bg-surface text-ink border border-rule-strong hover:bg-surface-hover hover:border-ink-3",
  ghost: "bg-transparent text-ink-2 hover:bg-hover-tint",
  danger: "bg-surface text-danger-700 border border-danger-700 hover:bg-danger-100",
  "danger-ghost": "bg-transparent text-danger-700 hover:bg-danger-100",
  link: "bg-transparent text-blue-700 underline-offset-[3px] hover:underline px-0! h-auto!",
};

const sizes: Record<ButtonSize, string> = {
  sm: "h-[30px] px-2.5 text-[13px] gap-1.5",
  md: "h-9 px-3.5 text-[14px] gap-1.5",
  lg: "h-11 px-[18px] text-[15px] gap-1.5",
};

export function buttonClass(variant: ButtonVariant = "secondary", size: ButtonSize = "md", extra?: string) {
  return cn(
    "inline-flex items-center justify-center rounded-sm font-medium whitespace-nowrap select-none",
    "transition-colors duration-[var(--dur-fast)] ease-quad touch-target",
    "disabled:opacity-45 disabled:pointer-events-none",
    variants[variant],
    sizes[size],
    extra,
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <svg className={cn("animate-spin", className)} width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2" />
      <path d="M14.5 8A6.5 6.5 0 0 0 8 1.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/** Spinner shows only after 150ms to avoid flicker (Part 9.10). */
function useDelayed(flag: boolean, ms = 150) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (!flag) {
      const reset = setTimeout(() => setShow(false), 0);
      return () => clearTimeout(reset);
    }
    const t = setTimeout(() => setShow(true), ms);
    return () => clearTimeout(t);
  }, [flag, ms]);
  return flag && show;
}

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
  loading?: boolean;
};

export const Button = forwardRef<HTMLButtonElement, Props>(function Button(
  { variant = "secondary", size = "md", icon, loading = false, className, children, type = "button", disabled, ...rest },
  ref,
) {
  const spin = useDelayed(loading);
  return (
    <button
      ref={ref}
      type={type}
      className={buttonClass(variant, size, cn("quad-submit relative overflow-hidden", className))}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {spin ? <Spinner /> : icon}
      {children}
    </button>
  );
});

export function ButtonLink({
  href,
  variant = "secondary",
  size = "md",
  icon,
  className,
  children,
  external,
  ...rest
}: {
  href: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
  className?: string;
  children: ReactNode;
  external?: boolean;
} & Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "href">) {
  if (external) {
    return (
      <a href={href} target="_blank" rel="noreferrer" className={buttonClass(variant, size, className)} {...rest}>
        {icon}
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={buttonClass(variant, size, className)} {...rest}>
      {icon}
      {children}
    </Link>
  );
}

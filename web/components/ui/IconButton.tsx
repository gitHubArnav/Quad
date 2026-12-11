"use client";
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Tooltip } from "./Tooltip";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string;
  size?: "sm" | "md";
  tooltip?: boolean;
  tooltipSide?: "top" | "right" | "bottom";
  children: ReactNode;
};

/** 32px square ghost button (28px small). aria-label required; tooltip after 400ms. */
export const IconButton = forwardRef<HTMLButtonElement, Props>(function IconButton(
  { label, size = "md", tooltip = true, tooltipSide = "top", className, children, type = "button", ...rest },
  ref,
) {
  const button = (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-sm text-ink-3 transition-colors duration-[var(--dur-fast)]",
        "hover:bg-hover-tint hover:text-ink disabled:opacity-45 disabled:pointer-events-none touch-target",
        size === "md" ? "size-8" : "size-7",
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
  return tooltip ? (
    <Tooltip label={label} side={tooltipSide}>
      {button}
    </Tooltip>
  ) : (
    button
  );
});

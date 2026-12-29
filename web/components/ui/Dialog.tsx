"use client";
import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { IconButton } from "./IconButton";

/**
 * Modal built on the native <dialog> (showModal gives the focus trap and inert page).
 * Desktop: centered, max 480px (forms 560px), radius 10. Mobile: bottom sheet.
 * Focus returns to the trigger on close. Esc and scrim close unless `dirty` (then confirm).
 */
export function Dialog({
  open,
  onClose,
  title,
  children,
  actions,
  wide = false,
  dirty = false,
  className,
  variant = "modal",
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
  actions?: ReactNode;
  wide?: boolean;
  dirty?: boolean;
  className?: string;
  variant?: "modal" | "drawer" | "palette";
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const returnTo = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) {
      returnTo.current = document.activeElement as HTMLElement | null;
      el.showModal();
    } else if (!open && el.open) {
      el.close();
    }
  }, [open]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onDialogClose = () => {
      returnTo.current?.focus?.();
    };
    el.addEventListener("close", onDialogClose);
    return () => {
      el.removeEventListener("close", onDialogClose);
      // A dialog can be removed during navigation while still open. Explicitly
      // close it so the browser releases its modal/inert state immediately.
      if (el.open) el.close();
    };
  }, []);

  const requestClose = () => {
    if (dirty && !window.confirm("Discard your changes?")) return;
    onClose();
  };

  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        requestClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) requestClose();
      }}
      aria-labelledby="dialog-title"
      className={cn(
        "m-0 max-h-none max-w-none bg-transparent p-0 backdrop:bg-scrim",
        variant === "modal" && "fixed inset-x-0 bottom-0 top-auto w-full md:inset-0 md:m-auto md:h-fit",
        variant === "drawer" && "fixed inset-0 ml-auto h-full w-full md:w-[480px] xl:w-[520px]",
        variant === "palette" && "fixed inset-0 h-full w-full md:mx-auto md:mt-[12vh] md:h-fit md:w-[600px]",
      )}
    >
      {open && (
        <div
          className={cn(
            "flex flex-col bg-surface text-ink",
            variant === "modal" &&
              cn(
                "anim-sheet max-h-[92vh] w-full rounded-t-lg md:anim-fade md:mx-auto md:rounded-lg md:shadow-pop",
                wide ? "md:max-w-[560px]" : "md:max-w-[480px]",
              ),
            variant === "drawer" && "anim-drawer h-full w-full shadow-drawer md:rounded-l-lg",
            variant === "palette" && "anim-fade h-full w-full md:h-auto md:max-h-[60vh] md:rounded-lg md:shadow-pop",
            className,
          )}
        >
          {variant === "modal" && (
            <>
              <div className="mx-auto mt-2 h-1 w-9 rounded-[999px] bg-rule-strong md:hidden" aria-hidden="true" />
              <div className="flex items-start justify-between gap-4 px-6 pt-5 md:pt-6">
                <h2 id="dialog-title" className="display-s">
                  {title}
                </h2>
                <IconButton label="Close" onClick={requestClose} tooltip={false} className="-mr-2 -mt-1">
                  <X size={16} strokeWidth={1.75} />
                </IconButton>
              </div>
              {children && <div className="overflow-y-auto px-6 pb-2 pt-4">{children}</div>}
              {actions && <div className={cn("flex flex-wrap justify-end gap-2 px-6 pb-6 safe-bottom", children ? "pt-4" : "pt-2")}>{actions}</div>}
            </>
          )}
          {variant === "drawer" && (
            <>
              <div className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-rule px-5">
                <div id="dialog-title" className="min-w-0 flex-1">
                  {title}
                </div>
                <IconButton label="Close" onClick={requestClose} tooltip={false}>
                  <X size={16} strokeWidth={1.75} />
                </IconButton>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">{children}</div>
              {actions && <div className="flex shrink-0 items-center gap-2 border-t border-rule px-5 py-3 safe-bottom">{actions}</div>}
            </>
          )}
          {variant === "palette" && children}
        </div>
      )}
    </dialog>
  );
}

/** Confirm dialog: secondary cancel + primary/danger confirm. */
export function ConfirmDialog({
  open,
  onClose,
  title,
  body,
  confirmLabel,
  onConfirm,
  danger = false,
  loading = false,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  body?: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
  danger?: boolean;
  loading?: boolean;
  children?: ReactNode;
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      actions={
        <>
          <ConfirmButtons onClose={onClose} onConfirm={onConfirm} confirmLabel={confirmLabel} danger={danger} loading={loading} />
        </>
      }
    >
      {body || children ? <>{body && <p className="text-[15px] leading-[23px] text-ink-2">{body}</p>}{children}</> : null}
    </Dialog>
  );
}

import { Button } from "./Button";
function ConfirmButtons({
  onClose,
  onConfirm,
  confirmLabel,
  danger,
  loading,
}: {
  onClose: () => void;
  onConfirm: () => void;
  confirmLabel: string;
  danger: boolean;
  loading: boolean;
}) {
  return (
    <>
      <Button variant="secondary" onClick={onClose}>
        Cancel
      </Button>
      <Button variant={danger ? "danger" : "primary"} onClick={onConfirm} loading={loading}>
        {confirmLabel}
      </Button>
    </>
  );
}

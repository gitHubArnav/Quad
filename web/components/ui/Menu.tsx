"use client";
import { ChevronRight } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Close on outside click and Escape; return focus to the trigger. */
function useDismiss(open: boolean, close: () => void, refs: React.RefObject<HTMLElement | null>[]) {
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (refs.some((r) => r.current?.contains(e.target as Node))) return;
      close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        close();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [open, close, refs]);
}

/** Anchored popover panel. `trigger` receives props to spread on the trigger element. */
export function Popover({
  trigger,
  children,
  align = "start",
  side = "bottom",
  className,
  open: controlledOpen,
  onOpenChange,
  label,
}: {
  trigger: (p: { ref: React.Ref<HTMLButtonElement>; onClick: () => void; "aria-expanded": boolean; "aria-controls": string; "aria-haspopup": "dialog" }) => ReactNode;
  children: ReactNode | ((close: () => void) => ReactNode);
  align?: "start" | "end";
  side?: "bottom" | "top";
  className?: string;
  open?: boolean;
  onOpenChange?: (o: boolean) => void;
  label: string;
}) {
  const [innerOpen, setInnerOpen] = useState(false);
  const open = controlledOpen ?? innerOpen;
  const setOpen = useCallback((o: boolean) => (onOpenChange ? onOpenChange(o) : setInnerOpen(o)), [onOpenChange]);
  const id = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), [setOpen]);
  useDismiss(open, close, [triggerRef, panelRef]);
  const wasOpen = useRef(false);
  useEffect(() => {
    if (open) panelRef.current?.querySelector<HTMLElement>("button, a, input, select, textarea, [tabindex]")?.focus();
    else if (wasOpen.current && panelRef.current === null && document.activeElement === document.body) triggerRef.current?.focus();
    wasOpen.current = open;
  }, [open]);
  return (
    <span className="relative inline-flex">
      {trigger({ ref: triggerRef, onClick: () => setOpen(!open), "aria-expanded": open, "aria-controls": id, "aria-haspopup": "dialog" })}
      {open && (
        <div
          ref={panelRef}
          id={id}
          role="dialog"
          aria-label={label}
          className={cn(
            "anim-fade absolute z-40 rounded-md border border-rule bg-surface shadow-pop",
            side === "bottom" ? "top-full mt-1.5" : "bottom-full mb-1.5",
            align === "start" ? "left-0" : "right-0",
            className,
          )}
        >
          {typeof children === "function" ? children(close) : children}
        </div>
      )}
    </span>
  );
}

export type MenuItem =
  | { type?: "item"; label: string; onSelect: () => void; icon?: ReactNode; danger?: boolean; disabled?: boolean; href?: string }
  | { type: "divider" }
  | { type: "submenu"; label: string; items: { label: string; onSelect: () => void; current?: boolean }[] };

/** Accessible menu button: arrow keys, Home/End, Esc, typeahead. */
export function Menu({
  trigger,
  items,
  align = "end",
  side = "bottom",
  label,
}: {
  trigger: (p: { ref: React.Ref<HTMLButtonElement>; onClick: () => void; onKeyDown: (e: React.KeyboardEvent) => void; "aria-expanded": boolean; "aria-haspopup": "menu"; "aria-controls": string }) => ReactNode;
  items: MenuItem[];
  align?: "start" | "end";
  side?: "bottom" | "top";
  label: string;
}) {
  const [open, setOpen] = useState(false);
  const [sub, setSub] = useState<number | null>(null);
  const id = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const close = useCallback(() => {
    setOpen(false);
    setSub(null);
    triggerRef.current?.focus();
  }, []);
  useDismiss(open, close, [triggerRef, menuRef]);

  const focusables = () => Array.from(menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"])') ?? []);
  useEffect(() => {
    if (open) requestAnimationFrame(() => focusables()[0]?.focus());
  }, [open, sub]);

  const onMenuKey = (e: React.KeyboardEvent) => {
    const list = focusables();
    const i = list.indexOf(document.activeElement as HTMLElement);
    if (e.key === "ArrowDown") {
      e.preventDefault();
      list[(i + 1) % list.length]?.focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      list[(i - 1 + list.length) % list.length]?.focus();
    } else if (e.key === "Home") {
      e.preventDefault();
      list[0]?.focus();
    } else if (e.key === "End") {
      e.preventDefault();
      list[list.length - 1]?.focus();
    } else if (e.key === "ArrowLeft" && sub !== null) {
      e.preventDefault();
      setSub(null);
    } else if (e.key === "Tab") {
      close();
    } else if (e.key.length === 1 && /\S/.test(e.key)) {
      const match = list.find((el, j) => j > i && el.textContent?.toLowerCase().startsWith(e.key.toLowerCase())) ??
        list.find((el) => el.textContent?.toLowerCase().startsWith(e.key.toLowerCase()));
      match?.focus();
    }
  };

  const visible = sub !== null && items[sub]?.type === "submenu" ? (items[sub] as Extract<MenuItem, { type: "submenu" }>) : null;

  return (
    <span className="relative inline-flex">
      {trigger({
        ref: triggerRef,
        onClick: () => setOpen((o) => !o),
        onKeyDown: (e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setOpen(true);
          }
        },
        "aria-expanded": open,
        "aria-haspopup": "menu",
        "aria-controls": id,
      })}
      {open && (
        <div
          ref={menuRef}
          id={id}
          role="menu"
          aria-label={label}
          onKeyDown={onMenuKey}
          className={cn(
            "anim-fade absolute z-40 min-w-[200px] rounded-md border border-rule bg-surface p-1 shadow-pop",
            side === "bottom" ? "top-full mt-1.5" : "bottom-full mb-1.5",
            align === "end" ? "right-0" : "left-0",
          )}
        >
          {visible ? (
            <>
              <button role="menuitem" type="button" className={itemClass(false)} onClick={() => setSub(null)}>
                <ChevronRight size={16} strokeWidth={1.75} className="rotate-180 text-ink-3" aria-hidden="true" />
                {visible.label}
              </button>
              <div className="my-1 h-px bg-rule" role="separator" />
              {visible.items.map((s) => (
                <button
                  key={s.label}
                  role="menuitem"
                  type="button"
                  aria-current={s.current || undefined}
                  className={cn(itemClass(false), s.current && "font-bold text-ink")}
                  onClick={() => {
                    close();
                    s.onSelect();
                  }}
                >
                  {s.label}
                </button>
              ))}
            </>
          ) : (
            items.map((item, idx) =>
              item.type === "divider" ? (
                <div key={`d${idx}`} className="my-1 h-px bg-rule" role="separator" />
              ) : item.type === "submenu" ? (
                <button key={item.label} role="menuitem" type="button" aria-haspopup="menu" className={itemClass(false)} onClick={() => setSub(idx)}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowRight") {
                      e.preventDefault();
                      setSub(idx);
                    }
                  }}
                >
                  <span className="flex-1 text-left">{item.label}</span>
                  <ChevronRight size={16} strokeWidth={1.75} className="text-ink-3" aria-hidden="true" />
                </button>
              ) : item.href ? (
                <a key={item.label} role="menuitem" href={item.href} className={itemClass(Boolean(item.danger))} onClick={() => close()}>
                  {item.icon}
                  {item.label}
                </a>
              ) : (
                <button
                  key={item.label}
                  role="menuitem"
                  type="button"
                  aria-disabled={item.disabled || undefined}
                  className={itemClass(Boolean(item.danger), item.disabled)}
                  onClick={() => {
                    if (item.disabled) return;
                    close();
                    item.onSelect();
                  }}
                >
                  {item.icon}
                  {item.label}
                </button>
              ),
            )
          )}
        </div>
      )}
    </span>
  );
}

function itemClass(danger: boolean, disabled?: boolean) {
  return cn(
    "flex h-[34px] w-full items-center gap-2.5 rounded-sm px-2.5 text-left text-[14px] whitespace-nowrap",
    danger ? "text-danger-700 hover:bg-danger-100" : "text-ink-2 hover:bg-hover-tint hover:text-ink",
    "focus-visible:bg-blue-100 focus-visible:outline-none",
    disabled && "opacity-45 cursor-not-allowed",
  );
}

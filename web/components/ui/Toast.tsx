"use client";
import { AlertCircle, Check } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

type ToastInput = { message: string; tone?: "success" | "error" | "info"; action?: { label: string; onClick: () => void }; onExpire?: () => void };
type ToastItem = ToastInput & { id: number };

const ToastContext = createContext<{ toast: (t: ToastInput) => void; dismiss: (id: number) => void } | null>(null);

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside ToastProvider");
  return ctx.toast;
}

/** Bottom-left on desktop, bottom-center above the tab bar on mobile. Max 3 stacked. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(1);
  const dismiss = useCallback((id: number) => setItems((list) => list.filter((t) => t.id !== id)), []);
  const toast = useCallback((t: ToastInput) => {
    const id = nextId.current++;
    setItems((list) => [...list, { ...t, id }].slice(-3));
  }, []);
  const value = useMemo(() => ({ toast, dismiss }), [toast, dismiss]);

  useEffect(() => {
    const offline = () => toast({ message: "You're offline. Changes will retry when you're back.", tone: "info" });
    window.addEventListener("offline", offline);
    return () => window.removeEventListener("offline", offline);
  }, [toast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(72px+env(safe-area-inset-bottom))] z-[60] flex flex-col items-center gap-2 px-4 md:bottom-6 md:left-6 md:right-auto md:items-start md:px-0">
        {items.map((t) => (
          <ToastView key={t.id} item={t} onDone={() => dismiss(t.id)} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

function ToastView({ item, onDone }: { item: ToastItem; onDone: () => void }) {
  const [paused, setPaused] = useState(false);
  const remaining = useRef(item.action ? 8000 : 5000);
  const acted = useRef(false);
  useEffect(() => {
    if (paused) return;
    const start = Date.now();
    const t = setTimeout(() => {
      if (!acted.current) item.onExpire?.();
      onDone();
    }, remaining.current);
    return () => {
      clearTimeout(t);
      remaining.current -= Date.now() - start;
    };
  }, [paused, onDone, item]);
  const isError = item.tone === "error";
  return (
    <div
      role={isError ? "alert" : "status"}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className="anim-toast pointer-events-auto flex w-full max-w-[360px] items-center gap-2.5 rounded-md bg-ink px-3.5 py-2.5 text-[14px] leading-5 text-white shadow-pop md:w-[360px]"
    >
      {isError ? (
        <AlertCircle size={16} strokeWidth={1.75} className="shrink-0 text-danger-100" aria-hidden="true" />
      ) : (
        <Check size={16} strokeWidth={1.75} className="shrink-0 text-blue-200" aria-hidden="true" />
      )}
      <span className="flex-1">{item.message}</span>
      {item.action && (
        <button
          type="button"
          className="shrink-0 rounded-sm px-1.5 py-0.5 text-[14px] font-medium text-blue-200 hover:underline"
          onClick={() => {
            acted.current = true;
            item.action!.onClick();
            onDone();
          }}
        >
          {item.action.label}
        </button>
      )}
    </div>
  );
}

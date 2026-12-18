"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";

const HOLD_MS = 1100;

/** Deliberate, cancellable hold for irreversible actions. Supports pointer and keyboard. */
export function HoldToConfirmButton({
  onConfirm,
  disabled,
  loading,
  children,
}: {
  onConfirm: () => void | Promise<void>;
  disabled?: boolean;
  loading?: boolean;
  children: string;
}) {
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState("Press and hold to confirm.");
  const started = useRef<number | null>(null);
  const frame = useRef<number | null>(null);
  const fired = useRef(false);

  const stop = (cancelled: boolean) => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
    started.current = null;
    if (cancelled && !fired.current && progress < 1) {
      setProgress(0);
      setMessage("Hold canceled. Try again.");
    }
  };

  const tick = () => {
    if (started.current === null || fired.current) return;
    const next = Math.min(1, (performance.now() - started.current) / HOLD_MS);
    setProgress(next);
    if (next === 1) {
      fired.current = true;
      started.current = null;
      setMessage("Confirmed.");
      void Promise.resolve(onConfirm()).then(() => {
        fired.current = false;
        setProgress(0);
        setMessage("Press and hold to confirm.");
      }, () => {
        fired.current = false;
        setProgress(0);
        setMessage("That didn’t go through. Try again.");
      });
      return;
    }
    frame.current = requestAnimationFrame(tick);
  };

  const begin = () => {
    if (disabled || loading || started.current !== null || fired.current) return;
    fired.current = false;
    started.current = performance.now();
    setMessage("Keep holding…");
    frame.current = requestAnimationFrame(tick);
  };

  useEffect(() => () => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
  }, []);

  return (
    <div className="grid justify-items-end gap-1">
      <Button
        type="button"
        variant="danger"
        disabled={disabled || loading}
        loading={loading}
        aria-label={`${children}. Press and hold to confirm.`}
        aria-describedby="hold-confirm-status"
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          begin();
        }}
        onPointerUp={() => stop(true)}
        onPointerCancel={() => stop(true)}
        onKeyDown={(event) => {
          if ((event.key === " " || event.key === "Enter") && !event.repeat) {
            event.preventDefault();
            begin();
          }
        }}
        onKeyUp={(event) => {
          if (event.key === " " || event.key === "Enter") {
            event.preventDefault();
            stop(true);
          }
        }}
        onBlur={() => stop(true)}
        className="relative overflow-hidden"
      >
        <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 bg-danger-100 transition-[width] duration-75" style={{ width: `${progress * 100}%` }} />
        <span className="relative">{children}</span>
      </Button>
      <span id="hold-confirm-status" role="status" aria-live="polite" className="text-[11px] leading-4 text-ink-3">
        {message}
      </span>
    </div>
  );
}

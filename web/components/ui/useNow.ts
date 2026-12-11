"use client";
import { useSyncExternalStore } from "react";

// One shared minute ticker. Returns null during server rendering and hydration so
// time-dependent text never mismatches; the client fills it in right after.
let current: Date | null = null;
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | null = null;

function subscribe(cb: () => void) {
  listeners.add(cb);
  if (!current) {
    current = new Date();
    queueMicrotask(() => listeners.forEach((l) => l()));
  }
  if (!timer) {
    timer = setInterval(() => {
      current = new Date();
      listeners.forEach((l) => l());
    }, 60_000);
  }
  return () => {
    listeners.delete(cb);
    if (!listeners.size && timer) {
      clearInterval(timer);
      timer = null;
    }
  };
}

export function useNow(): Date | null {
  return useSyncExternalStore(
    subscribe,
    () => current,
    () => null,
  );
}

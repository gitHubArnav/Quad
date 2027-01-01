"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { ActionResult } from "@/lib/types";

export function ActionPanel({ action, children, submitLabel, success = "Saved.", localDates = false }: {
  action: (form: FormData) => Promise<ActionResult>; children: ReactNode; submitLabel: string; success?: string; localDates?: boolean;
}) {
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const router = useRouter();
  return <form className="grid gap-3" onSubmit={(event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (localDates) for (const key of ["startsAt", "endsAt"]) {
      const value = String(form.get(key) ?? "");
      if (value && Number.isFinite(new Date(value).getTime())) form.set(key, new Date(value).toISOString());
    }
    start(async () => {
      try {
        const result = await action(form);
        setMessage(result.ok ? { ok: true, text: success } : { ok: false, text: result.error });
        if (result.ok) router.refresh();
      } catch { setMessage({ ok: false, text: "Couldn’t save. Please try again." }); }
    });
  }}>
    {children}
    <button type="submit" disabled={pending} className="h-10 justify-self-start rounded-sm bg-blue-700 px-4 text-[14px] font-semibold text-white disabled:opacity-60">{pending ? "Saving…" : submitLabel}</button>
    {message && <p role={message.ok ? "status" : "alert"} className={message.ok ? "text-[14px] text-green-800" : "text-[14px] text-red-800"}>{message.text}</p>}
  </form>;
}

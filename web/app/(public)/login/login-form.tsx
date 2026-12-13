"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { UclaMark } from "@/components/brand/QuadMark";
import { Button } from "@/components/ui/Button";
import { Field, FieldError, Input } from "@/components/ui/Field";
import { EMAIL_RE } from "@/lib/env";
import { cn } from "@/lib/cn";
import { sendCode, verifyCode } from "./actions";

function safeNext(next: string | null): string | null {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : null;
}

export function LoginForm({ configured }: { configured: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const [stage, setStage] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [digits, setDigits] = useState<string[]>(Array(6).fill(""));
  const [resendIn, setResendIn] = useState(30);
  const inputs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    if (stage !== "code" || resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [stage, resendIn]);

  const submitEmail = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!EMAIL_RE.test(email.trim())) {
      setError("Enter a valid email address.");
      return;
    }
    setBusy(true);
    setError(null);
    const res = await sendCode(email.trim());
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setStage("code");
    setResendIn(30);
    setDigits(Array(6).fill(""));
    setTimeout(() => inputs.current[0]?.focus(), 50);
  };

  const verify = async (code = digits.join("")) => {
    if (code.length !== 6) {
      setError("That code didn't work. Check it or resend.");
      return;
    }
    setBusy(true);
    setError(null);
    const res = await verifyCode(email.trim(), code);
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    router.replace(next ?? (res.data.onboarded ? "/for-you" : "/onboarding"));
    router.refresh();
  };

  const setDigit = (i: number, v: string) => {
    const clean = v.replace(/\D/g, "");
    if (clean.length > 1) {
      // Paste-to-fill
      const filled = clean.slice(0, 6).split("");
      const nextDigits = Array(6).fill("").map((_, j) => filled[j] ?? "");
      setDigits(nextDigits);
      inputs.current[Math.min(filled.length, 5)]?.focus();
      if (filled.length === 6) void verify(nextDigits.join(""));
      return;
    }
    const nextDigits = [...digits];
    nextDigits[i] = clean;
    setDigits(nextDigits);
    if (clean && i < 5) inputs.current[i + 1]?.focus();
    if (clean && i === 5 && nextDigits.every(Boolean)) void verify(nextDigits.join(""));
  };

  if (!configured) {
    return (
      <div className="rounded-lg border border-rule bg-surface p-8">
        <h1 className="display-s">Sign in</h1>
        <p className="mt-3 text-[14px] leading-5 text-ink-2">Sign-in isn&apos;t configured on this server yet.</p>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-rule bg-surface p-6 md:p-8">
      {stage === "email" ? (
        <form key="email" className="anim-fade" onSubmit={submitEmail} noValidate>
          <h1 className="display-s" tabIndex={-1}>
            Sign in
          </h1>
          <Field label="Email" error={error} className="mt-6">
            {({ id, describedBy }) => (
              <Input
                id={id}
                type="email"
                autoComplete="email"
                inputMode="email"
                placeholder="you@example.com"
                value={email}
                invalid={Boolean(error)}
                aria-describedby={describedBy}
                onChange={(e) => setEmail(e.target.value)}
                onBlur={() => {
                  if (email && !EMAIL_RE.test(email.trim())) setError("Enter a valid email address.");
                }}
                autoFocus
              />
            )}
          </Field>
          <Button type="submit" variant="primary" size="lg" className="mt-5 w-full" loading={busy}>
            Send sign-in email
          </Button>
          <p className="mt-6 flex items-center gap-1.5 border-t border-rule pt-4 text-[14px] text-ink-3">
            Built for <UclaMark height={14} /> students
          </p>
        </form>
      ) : (
        <form
          key="code"
          className="anim-fade"
          onSubmit={(e) => {
            e.preventDefault();
            void verify();
          }}
        >
          <h1 className="display-s" tabIndex={-1}>
            Check your email
          </h1>
          <p className="mt-2 text-[14px] leading-5 text-ink-2">
            We sent a sign-in email to {email.trim()}. Click its link to sign in. If your email contains a 6-digit code instead, enter it below. {" "}
            <button
              type="button"
              className="font-medium text-blue-700 hover:underline"
              onClick={() => {
                setStage("email");
                setError(null);
              }}
            >
              Change
            </button>
          </p>
          <fieldset className="mt-6">
            <legend className="sr-only">6-digit code</legend>
            <div className="flex justify-between gap-2">
              {digits.map((d, i) => (
                <input
                  key={i}
                  ref={(el) => {
                    inputs.current[i] = el;
                  }}
                  aria-label={`Digit ${i + 1}`}
                  inputMode="numeric"
                  autoComplete={i === 0 ? "one-time-code" : "off"}
                  maxLength={i === 0 ? 6 : 1}
                  value={d}
                  onChange={(e) => setDigit(i, e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Backspace" && !digits[i] && i > 0) inputs.current[i - 1]?.focus();
                    if (e.key === "ArrowLeft" && i > 0) inputs.current[i - 1]?.focus();
                    if (e.key === "ArrowRight" && i < 5) inputs.current[i + 1]?.focus();
                  }}
                  className={cn(
                    "h-[52px] w-11 rounded-sm border bg-surface text-center font-mono text-[22px] text-ink focus:border-blue-600",
                    error ? "border-danger-700" : "border-rule-strong",
                  )}
                />
              ))}
            </div>
          </fieldset>
          {error && <FieldError id="code-error">{error}</FieldError>}
          <Button type="submit" variant="primary" size="lg" className="mt-5 w-full" loading={busy}>
            Verify
          </Button>
          <p className="mt-4 text-center text-[14px] text-ink-3">
            {resendIn > 0 ? (
              <span className="meta">Resend in 0:{String(resendIn).padStart(2, "0")}</span>
            ) : (
              <button type="button" className="font-medium text-blue-700 hover:underline" onClick={() => void submitEmail()}>
                Resend email
              </button>
            )}
          </p>
        </form>
      )}
    </div>
  );
}

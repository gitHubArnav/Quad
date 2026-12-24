"use client";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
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

export function LoginForm({ configured, mode = "signin", club = false }: { configured: boolean; mode?: "signin" | "register"; club?: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const next = club ? "/club/applications" : safeNext(params.get("next"));
  const [stage, setStage] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [digits, setDigits] = useState<string[]>(Array(8).fill(""));
  const [resendIn, setResendIn] = useState(30);
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const nameError = error === "Tell us what to call you." || error === "Keep your name under 60 characters.";

  useEffect(() => {
    if (stage !== "code" || resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [stage, resendIn]);

  const submitEmail = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (mode === "register" && !displayName.trim()) {
      setError("Tell us what to call you.");
      return;
    }
    if (displayName.trim().length > 60) {
      setError("Keep your name under 60 characters.");
      return;
    }
    if (!EMAIL_RE.test(email.trim())) {
      setError("Enter a valid email address.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await sendCode(email.trim(), club, mode === "register", displayName.trim());
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setStage("code");
      setResendIn(30);
      setDigits(Array(8).fill(""));
      setTimeout(() => inputs.current[0]?.focus(), 50);
    } catch {
      setError("We couldn't send a code right now. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const verify = async (code = digits.join("")) => {
    if (code.length !== 8) {
      setError("That code didn't work. Check it or resend.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await verifyCode(email.trim(), code, club, mode === "register" ? displayName.trim() : undefined);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.replace(next ?? (res.data.onboarded ? "/for-you" : "/onboarding"));
    } catch {
      setError("We couldn't finish signing you in. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const setDigit = (i: number, v: string) => {
    const clean = v.replace(/\D/g, "");
    if (clean.length > 1) {
      // Paste-to-fill
      const filled = clean.slice(0, 8).split("");
      const nextDigits = Array(8).fill("").map((_, j) => filled[j] ?? "");
      setDigits(nextDigits);
      inputs.current[Math.min(filled.length, 7)]?.focus();
      if (filled.length === 8) void verify(nextDigits.join(""));
      return;
    }
    const nextDigits = [...digits];
    nextDigits[i] = clean;
    setDigits(nextDigits);
    if (clean && i < 7) inputs.current[i + 1]?.focus();
    if (clean && i === 7 && nextDigits.every(Boolean)) void verify(nextDigits.join(""));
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
            {mode === "register" ? "Create account" : "Sign in"}
          </h1>
          {mode === "register" && (
            <Field label="What should we call you?" error={nameError ? error : undefined} className="mt-6">
              {({ id, describedBy }) => (
                <Input
                  id={id}
                  type="text"
                  autoComplete="name"
                  placeholder="Your name"
                  value={displayName}
                  maxLength={60}
                  invalid={nameError}
                  aria-describedby={describedBy}
                  onChange={(e) => setDisplayName(e.target.value)}
                />
              )}
            </Field>
          )}
          <Field label="Email" error={mode === "register" && nameError ? undefined : error} className={mode === "register" ? "mt-4" : "mt-6"}>
            {({ id, describedBy }) => (
              <Input
                id={id}
                type="email"
                autoComplete="email"
                inputMode="email"
                placeholder="you@example.com"
                value={email}
                invalid={Boolean(error) && !(mode === "register" && nameError)}
                aria-describedby={mode === "register" && nameError ? undefined : describedBy}
                onChange={(e) => setEmail(e.target.value)}
                onBlur={() => {
                  if (email && !EMAIL_RE.test(email.trim())) setError("Enter a valid email address.");
                }}
                autoFocus
              />
            )}
          </Field>
          <Button type="submit" variant="primary" size="lg" className="mt-5 w-full" loading={busy}>
            {mode === "register" ? "Send verification code" : "Send verification code"}
          </Button>
          {!club && <p className="mt-4 text-[14px] text-ink-3">
            {mode === "register" ? "Already have an account? " : "New to Quad? "}
            <Link className="font-semibold text-ink underline underline-offset-4" href={mode === "register" ? "/login" : "/register"}>
              {mode === "register" ? "Sign in" : "Create account"}
            </Link>
          </p>}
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
            We sent a verification code to {email.trim()}. Enter the 8-digit code below to continue.
          </p>
          <fieldset className="mt-6">
            <legend className="sr-only">8-digit code</legend>
            <div className="grid w-full grid-cols-8 gap-1.5 sm:gap-2">
              {digits.map((d, i) => (
                <input
                  key={i}
                  ref={(el) => {
                    inputs.current[i] = el;
                  }}
                  aria-label={`Digit ${i + 1} of 8`}
                  inputMode="numeric"
                  autoComplete={i === 0 ? "one-time-code" : "off"}
                  maxLength={i === 0 ? 8 : 1}
                  value={d}
                  onChange={(e) => setDigit(i, e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Backspace" && !digits[i] && i > 0) inputs.current[i - 1]?.focus();
                    if (e.key === "ArrowLeft" && i > 0) inputs.current[i - 1]?.focus();
                    if (e.key === "ArrowRight" && i < 7) inputs.current[i + 1]?.focus();
                  }}
                  className={cn(
                    "h-[52px] min-w-0 w-full rounded-sm border bg-surface text-center font-mono text-[22px] text-ink focus:border-blue-600",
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
          <p className="mt-3 text-center text-[14px] text-ink-3">
            Need a different email?{" "}
            <button
              type="button"
              className="font-medium text-blue-700 hover:underline"
              onClick={() => {
                setStage("email");
                setError(null);
              }}
            >
              Change email
            </button>
          </p>
        </form>
      )}
    </div>
  );
}

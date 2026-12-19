import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { QuadLockup } from "@/components/brand/QuadMark";
import { isSupabaseConfigured } from "@/lib/env";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <div className="mx-auto max-w-[400px] px-4 pb-16 pt-12 md:pt-[120px]">
      <div className="mb-6 flex justify-center">
        <QuadLockup mark={28} /> <span className="ml-2 self-center text-[14px] font-medium text-ink-3">Applicant</span>
      </div>
      <Suspense fallback={<div className="h-[280px] rounded-lg border border-rule bg-surface" />}>
        <LoginForm configured={isSupabaseConfigured()} />
      </Suspense>
      <p className="meta mt-6 text-center text-ink-3">
        By continuing you agree to{" "}
        <Link href="/privacy" className="underline underline-offset-[3px] hover:text-ink">
          how we use your data
        </Link>
        .
      </p>
    </div>
  );
}

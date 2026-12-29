"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { QuadLockup } from "@/components/brand/QuadMark";
import { buttonClass } from "@/components/ui/Button";
import { cn } from "@/lib/cn";

/** Public header: lockup left; Explore + Sign in right. Bottom rule on scroll. */
export function PublicHeader() {
  const path = usePathname();
  const sentinel = useRef<HTMLDivElement>(null);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setScrolled(!e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <>
      <div ref={sentinel} className="h-px" aria-hidden="true" />
      <header className={cn("sticky top-0 z-20 bg-paper", scrolled && "border-b border-rule")}>
        <div className="mx-auto flex h-16 max-w-[1200px] items-center gap-4 px-4 md:px-6 lg:px-8">
          <Link href="/" aria-label="Quad home">
            <QuadLockup mark={24} />
          </Link>
          <nav aria-label="Public" className="ml-auto flex items-center gap-4">
            <Link href="/explore" aria-current={path === "/explore" ? "page" : undefined} className="text-[14px] font-medium text-ink-2 hover:text-ink">
              Explore
            </Link>
            <Link href={`/login${path !== "/" && path !== "/login" ? `?next=${encodeURIComponent(path)}` : ""}`} className={cn(buttonClass("secondary", "sm"), "public-sign-in public-applicant-sign-in")}>
              Sign in
            </Link>
            <Link href="/club-login" className={cn(buttonClass("secondary", "sm"), "public-sign-in")}>Club sign in</Link>
          </nav>
        </div>
      </header>
    </>
  );
}

export function PublicChrome({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <PublicHeader />
      <main id="main" className="flex-1">
        {children}
      </main>
    </div>
  );
}

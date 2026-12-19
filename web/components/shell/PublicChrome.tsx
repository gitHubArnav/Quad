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

export function PublicFooter({ contactEmail }: { contactEmail?: string }) {
  return (
    <footer className="border-t border-rule">
      <div className="meta mx-auto flex max-w-[1200px] flex-col gap-2 px-4 py-6 text-ink-3 md:flex-row md:items-center md:justify-between md:px-6 lg:px-8">
        <span className="flex items-center gap-2"><QuadLockup mark={20} /> <span>© 2026 Quad</span></span>
        <span className="flex gap-2">
          <Link href="/privacy" className="hover:text-ink">
            Privacy
          </Link>
          {contactEmail && (
            <>
              <span aria-hidden="true">·</span>
              <a href={`mailto:${contactEmail}`} className="hover:text-ink">
                Contact
              </a>
            </>
          )}
        </span>
      </div>
    </footer>
  );
}

export function PublicChrome({ children, contactEmail }: { children: ReactNode; contactEmail?: string }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <PublicHeader />
      <main id="main" className="flex-1">
        {children}
      </main>
      <PublicFooter contactEmail={contactEmail} />
    </div>
  );
}

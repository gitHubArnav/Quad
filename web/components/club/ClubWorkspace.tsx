"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, CalendarClock, ClipboardList, LayoutDashboard, LogOut, Settings, SunMoon, Newspaper } from "lucide-react";
import { signOut } from "@/app/(app)/actions/profile";
import { QuadLockup, QuadMark } from "@/components/brand/QuadMark";
import { cn } from "@/lib/cn";
import type { ReactNode } from "react";

const links = [
  { href: "/club", label: "Dashboard", icon: LayoutDashboard },
  { href: "/club/applications", label: "Applications", icon: ClipboardList },
  { href: "/club/scheduling", label: "Scheduling", icon: CalendarClock },
  { href: "/club/scoring", label: "Scoring", icon: BarChart3 },
  { href: "/club/appearance", label: "Appearance", icon: SunMoon },
  { href: "/club/posts", label: "Posts", icon: Newspaper },
  { href: "/club/settings", label: "Settings", icon: Settings },
];

export function ClubWorkspace({ children, email }: { children: ReactNode; email: string }) {
  const path = usePathname();
  return (
    <div className="flex min-h-0 flex-1 flex-col md:pl-16 lg:pl-[232px] xl:pl-[248px]">
      <aside className="border-b border-rule bg-surface-sunken p-4 md:fixed md:inset-y-0 md:left-0 md:z-30 md:flex md:w-16 md:flex-col md:border-b-0 md:border-r md:p-3 lg:w-[232px] xl:w-[248px]">
        <Link href="/club" aria-label="Quad club dashboard" className="flex h-12 items-center justify-center lg:justify-start lg:pl-2.5"><span className="lg:hidden"><QuadMark size={22} title={null} /></span><span className="hidden lg:inline-flex"><QuadLockup mark={22} /></span></Link>
        <p className="eyebrow mt-5 text-ink-3 md:hidden lg:block">Club workspace</p>
        <nav aria-label="Club navigation" className="mt-3 flex flex-wrap gap-1 md:flex-col">
          {links.map(({ href, label, icon: Icon }) => {
            const active = href === "/club" ? path === href : path === href || path.startsWith(`${href}/`);
            return (
              <Link key={href} href={href} aria-current={active ? "page" : undefined} aria-label={label} title={label}
                className={cn("flex h-[34px] items-center gap-2.5 rounded-sm border border-transparent px-2.5 text-[14px] font-medium text-ink-2 hover:bg-hover-tint md:justify-center md:px-0 lg:justify-start lg:px-2.5", active && "border-rule bg-surface font-bold text-ink")}>
                <Icon size={16} strokeWidth={1.75} aria-hidden="true" /><span className="md:sr-only lg:not-sr-only">{label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="mt-4 md:mt-auto">
          <p className="truncate text-[12px] text-ink-3 md:hidden lg:block" title={email}>{email}</p>
          <button type="button" aria-label="Sign out" title="Sign out" className="mt-2 flex items-center gap-3 rounded-sm px-3 py-2 text-[14px] font-medium text-ink-2 hover:bg-hover-tint md:justify-center md:px-0 lg:justify-start lg:px-3" onClick={async () => { await signOut(); window.location.assign("/"); }}>
            <LogOut size={16} aria-hidden="true" /><span className="md:sr-only lg:not-sr-only">Sign out</span>
          </button>
        </div>
      </aside>
      <div data-quad-page="club-workspace" className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

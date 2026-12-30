"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, ClipboardList, LayoutDashboard, LogOut, Settings, SunMoon, Newspaper } from "lucide-react";
import { signOut } from "@/app/(app)/actions/profile";
import { QuadLockup } from "@/components/brand/QuadMark";
import { cn } from "@/lib/cn";
import type { ReactNode } from "react";

const links = [
  { href: "/club", label: "Dashboard", icon: LayoutDashboard },
  { href: "/club/applications", label: "Applications", icon: ClipboardList },
  { href: "/club/scoring", label: "Scoring", icon: BarChart3 },
  { href: "/club/appearance", label: "Appearance", icon: SunMoon },
  { href: "/club/posts", label: "Posts", icon: Newspaper },
  { href: "/club/settings", label: "Settings", icon: Settings },
];

export function ClubWorkspace({ children, email }: { children: ReactNode; email: string }) {
  const path = usePathname();
  return (
    <div className="flex min-h-0 flex-1 flex-col md:pl-[232px]">
      <aside className="border-b border-rule bg-surface-sunken p-4 md:fixed md:inset-y-0 md:left-0 md:flex md:w-[232px] md:flex-col md:border-b-0 md:border-r">
        <Link href="/club" aria-label="Quad club dashboard"><QuadLockup mark={32} /></Link>
        <p className="eyebrow mt-5 text-ink-3">Club workspace</p>
        <nav aria-label="Club navigation" className="mt-3 flex flex-wrap gap-2 md:flex-col">
          {links.map(({ href, label, icon: Icon }) => {
            const active = href === "/club" ? path === href : path === href || path.startsWith(`${href}/`);
            return (
              <Link key={href} href={href} aria-current={active ? "page" : undefined}
                className={cn("flex items-center gap-3 rounded-sm px-3 py-2 text-[14px] font-medium text-ink-2 hover:bg-hover-tint", active && "bg-surface text-ink shadow-sm")}>
                <Icon size={18} aria-hidden="true" />{label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-4 md:mt-auto">
          <p className="truncate text-[12px] text-ink-3" title={email}>{email}</p>
          <button type="button" className="mt-2 flex items-center gap-3 rounded-sm px-3 py-2 text-[14px] font-medium text-ink-2 hover:bg-hover-tint" onClick={async () => { await signOut(); window.location.assign("/"); }}>
            <LogOut size={18} aria-hidden="true" />Sign out
          </button>
        </div>
      </aside>
      <div data-quad-page="club-workspace" className="min-w-0">{children}</div>
    </div>
  );
}

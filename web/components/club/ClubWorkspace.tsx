"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BarChart3, CalendarClock, ChevronUp, ClipboardList, LayoutDashboard, LogOut, Settings, SunMoon, Newspaper, UserRound } from "lucide-react";
import { signOut } from "@/app/(app)/actions/profile";
import { QuadLockup, QuadMark } from "@/components/brand/QuadMark";
import { Avatar } from "@/components/ui/Bits";
import { Menu } from "@/components/ui/Menu";
import { cn } from "@/lib/cn";
import type { ReactNode } from "react";

const links = [
  { href: "/club", label: "Dashboard", icon: LayoutDashboard },
  { href: "/club/applications", label: "Applications", icon: ClipboardList },
  { href: "/club/scheduling", label: "Scheduling", icon: CalendarClock },
  { href: "/club/scoring", label: "Scoring", icon: BarChart3 },
  { href: "/club/posts", label: "Posts", icon: Newspaper },
];

export function ClubWorkspace({ children, email }: { children: ReactNode; email: string }) {
  const path = usePathname();
  const router = useRouter();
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
        <div className="mt-4 md:mt-auto [&>span]:w-full">
          <Menu
            label="Club account"
            side="top"
            align="start"
            items={[
              { label: "Profile", onSelect: () => router.push("/club/profile"), icon: <UserRound size={16} strokeWidth={1.75} /> },
              { label: "Appearance", onSelect: () => router.push("/club/appearance"), icon: <SunMoon size={16} strokeWidth={1.75} /> },
              { label: "Settings", onSelect: () => router.push("/club/settings"), icon: <Settings size={16} strokeWidth={1.75} /> },
              { type: "divider" },
              { label: "Sign out", icon: <LogOut size={16} strokeWidth={1.75} />, onSelect: async () => { await signOut(); window.location.assign("/"); } },
            ]}
            trigger={(props) => (
              <button {...props} type="button" aria-label="Club account menu" title={email}
                className="flex h-10 w-full items-center justify-center gap-2.5 rounded-sm px-1 text-[14px] font-medium text-ink-2 hover:bg-hover-tint lg:justify-start lg:px-2">
                <Avatar name={null} email={email} size={24} />
                <span className="hidden min-w-0 flex-1 truncate text-left lg:inline">{email}</span>
                <ChevronUp size={14} className="hidden text-ink-3 lg:inline" aria-hidden="true" />
              </button>
            )}
          />
        </div>
      </aside>
      <div data-quad-page="club-workspace" className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

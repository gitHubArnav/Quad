"use client";
import {
  AlertCircle,
  CalendarDays,
  CircleHelp,
  Newspaper,
  FileText,
  ClipboardList,
  ChevronUp,
  Compass,
  KanbanSquare,
  LifeBuoy,
  LogOut,
  RefreshCw,
  Search,
  Settings,
  Shield,
  Sparkle,
  SunMoon,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { QuadLockup, QuadMark } from "@/components/brand/QuadMark";
import { Avatar, Kbd } from "@/components/ui/Bits";
import { Menu } from "@/components/ui/Menu";
import { Tooltip } from "@/components/ui/Tooltip";
import { cn } from "@/lib/cn";
import { relativeTime } from "@/lib/dates";
import { useNow } from "@/components/ui/useNow";
import { signOut } from "@/app/(app)/actions/profile";
import { useUserState } from "@/components/quad/UserState";
import { CommandPalette } from "./CommandPalette";
import { HelpDialog } from "./HelpDialog";
import type { PaletteClub } from "./ClubIndex";
import { ClubWorkspace } from "@/components/club/ClubWorkspace";

export type ShellCounts = { saved: number; tracker: number; upcoming48h: number; overdueReminder: boolean };
export type SyncInfo = { connected: boolean; status: "active" | "error" | "revoked" | null; lastSyncedAt: string | null };

type ShellApi = { inShell: boolean; openPalette: (mode?: "default" | "track", onTrack?: (c: PaletteClub) => void) => void; openHelp: () => void };
const ShellCtx = createContext<ShellApi>({ inShell: false, openPalette: () => undefined, openHelp: () => undefined });
export const useShell = () => useContext(ShellCtx);

const NAV: { href: string; label: string; shortLabel?: string; icon: LucideIcon; key: keyof ShellCounts | null }[] = [
  { href: "/for-you", label: "Dashboard", icon: Sparkle, key: null },
  { href: "/explore", label: "Explore", icon: Compass, key: null },
  { href: "/tracker", label: "Tracker", icon: KanbanSquare, key: "tracker" },
  { href: "/applications", label: "Applicant Portal", shortLabel: "Apply", icon: ClipboardList, key: null },
  { href: "/calendar", label: "Calendar", icon: CalendarDays, key: "upcoming48h" },
  { href: "/posts", label: "Posts", icon: Newspaper, key: null },
  { href: "/documents", label: "Documents", icon: FileText, key: null },
];

function isActive(path: string, href: string, from: string | null) {
  if (path.startsWith("/clubs/")) {
    const src = (from ?? "Explore").toLowerCase().replace(" ", "-");
    return href === `/${src}`;
  }
  return path === href || path.startsWith(`${href}/`);
}

function useIsMac() {
  const [mac, setMac] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setMac(/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)), 0);
    return () => clearTimeout(t);
  }, []);
  return mac;
}

export function AppShell({
  children,
  user,
  counts,
  sync,
  googleConfigured,
}: {
  children: ReactNode;
  user: { name: string | null; email: string; avatarUrl: string | null; isAdmin: boolean };
  counts: ShellCounts;
  sync: SyncInfo;
  googleConfigured: boolean;
}) {
  const path = usePathname();
  const search = useSearchParams();
  const router = useRouter();
  const state = useUserState();
  const [palette, setPalette] = useState<{ open: boolean; mode: "default" | "track"; onTrack?: (c: PaletteClub) => void }>({ open: false, mode: "default" });
  const [help, setHelp] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const sentinel = useRef<HTMLDivElement>(null);
  const isMac = useIsMac();

  // Live counts follow optimistic state for saved/tracker.
  const liveCounts: ShellCounts = {
    ...counts,
    saved: state.signedIn ? state.saved.size : counts.saved,
    tracker: state.signedIn
      ? [...state.tracked.values()].filter((t) => t.status !== "result" && t.status !== "member").length
      : counts.tracker,
  };

  const openPalette = useCallback((mode: "default" | "track" = "default", onTrack?: (c: PaletteClub) => void) => setPalette({ open: true, mode, onTrack }), []);
  const api = { inShell: true, openPalette, openHelp: () => setHelp(true) };

  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setScrolled(!e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Focus the page h1 after route changes (Part 9.6).
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
    } else {
      document.querySelector<HTMLElement>("main h1[tabindex='-1']")?.focus({ preventScroll: true });
    }

    // Recover from a stale scroll lock left by an older dialog implementation
    // or an interrupted navigation. Native open dialogs manage their own lock.
    if (!document.querySelector("dialog[open]")) {
      document.documentElement.style.removeProperty("overflow");
      document.body.style.removeProperty("overflow");
    }
  }, [path]);

  // Global shortcuts (Part 9.3), ignored while typing.
  useEffect(() => {
    let gPending = 0;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      const typing = t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName);
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        openPalette();
        return;
      }
      if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
      if (document.querySelector("dialog[open]")) return;
      if (e.key === "/") {
        e.preventDefault();
        openPalette();
        return;
      }
      if (e.key === "g") {
        gPending = Date.now();
        return;
      }
      if (gPending && Date.now() - gPending < 1200) {
        const dest: Record<string, string> = { f: "/for-you", e: "/explore", t: "/tracker", c: "/calendar" };
        gPending = 0;
        if (dest[e.key]) {
          e.preventDefault();
          router.push(dest[e.key]);
          return;
        }
      }
      if (e.key === "t") {
        const scope = (t.closest("[data-club-id]") as HTMLElement | null) ?? document.querySelector<HTMLElement>("[data-club-page]");
        const btn = scope?.querySelector<HTMLElement>(`[data-shortcut="track"]`);
        if (btn) {
          e.preventDefault();
          btn.click();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openPalette, router]);

  const hideTabBar = path.startsWith("/onboarding");

  if (path === "/club" || path.startsWith("/club/")) {
    return <ClubWorkspace email={user.email}>{children}</ClubWorkspace>;
  }

  return (
    <ShellCtx.Provider value={api}>
      <div className="flex min-h-0 flex-1 flex-col md:pl-16 lg:pl-[232px] xl:pl-[248px]">
        <Sidebar counts={liveCounts} user={user} isMac={isMac} onSearch={() => openPalette()} onHelp={() => setHelp(true)} from={search.get("from")} />
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div ref={sentinel} className="h-px" aria-hidden="true" />
          <TopBar scrolled={scrolled} sync={sync} onSearch={() => openPalette()} user={user} />
          <main id="main" data-quad-page={path.startsWith("/clubs/") && path.endsWith("/apply") ? "apply" : path.split("/")[1]} className="min-w-0 flex-1 pb-[calc(72px+env(safe-area-inset-bottom))] md:pb-0">
            {children}
          </main>
        </div>
        {!hideTabBar && <TabBar counts={liveCounts} />}
      </div>
      <CommandPalette
        open={palette.open}
        mode={palette.mode}
        onTrackClub={palette.onTrack}
        onClose={() => setPalette((p) => ({ ...p, open: false }))}
        googleConnected={sync.connected}
        googleConfigured={googleConfigured}
      />
      <HelpDialog open={help} onClose={() => setHelp(false)} />
    </ShellCtx.Provider>
  );
}

function CountBadge({ value, gold, collapsed }: { value: number; gold?: boolean; collapsed?: boolean }) {
  if (!value) return null;
  if (collapsed) return <span aria-hidden="true" className={cn("absolute right-3 top-1.5 size-1.5 rounded-[999px]", gold ? "bg-gold-500" : "bg-blue-600")} />;
  return (
    <span className="meta ml-auto flex items-center gap-1.5 text-ink-3">
      {gold && <span aria-hidden="true" className="size-1.5 rounded-[999px] bg-gold-500" />}
      {value}
    </span>
  );
}

function Sidebar({
  counts,
  user,
  isMac,
  onSearch,
  onHelp,
  from,
}: {
  counts: ShellCounts;
  user: { name: string | null; email: string; avatarUrl: string | null; isAdmin: boolean };
  isMac: boolean;
  onSearch: () => void;
  onHelp: () => void;
  from: string | null;
}) {
  const path = usePathname();
  const router = useRouter();
  const navItem = (href: string, label: string, Icon: LucideIcon, badge: ReactNode, dotOnly: ReactNode, alert?: boolean) => {
    const active = isActive(path, href, from);
    return (
      <li key={href}>
        <Tooltip label={label} side="right" className="flex w-full lg:hidden">
          <Link
            href={href}
            aria-label={label}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative flex h-[34px] w-full items-center justify-center rounded-sm",
              active ? "border border-rule bg-surface text-blue-700" : "text-ink-3 hover:bg-hover-tint",
            )}
          >
            <Icon size={16} strokeWidth={1.75} aria-hidden="true" />
            {dotOnly}
            {alert && <span aria-hidden="true" className="absolute right-3 bottom-1.5 size-1.5 rounded-[999px] bg-danger-700" />}
          </Link>
        </Tooltip>
        <Link
          href={href}
          aria-current={active ? "page" : undefined}
          className={cn(
            "hidden h-[34px] items-center gap-2.5 rounded-sm border px-2.5 text-[14px] lg:flex",
            active ? "border-rule bg-surface font-bold text-ink" : "border-transparent font-medium text-ink-2 hover:bg-hover-tint",
          )}
        >
          <Icon size={16} strokeWidth={1.75} className={active ? "text-blue-700" : "text-ink-3"} aria-hidden="true" />
          {label}
          {alert && <span className="sr-only">(overdue reminder)</span>}
          {alert && <span aria-hidden="true" className="size-1.5 rounded-[999px] bg-danger-700" />}
          {badge}
        </Link>
      </li>
    );
  };
  return (
    <nav aria-label="Main" className="fixed inset-y-0 left-0 z-30 hidden w-16 flex-col border-r border-rule bg-surface-sunken p-3 md:flex lg:w-[232px] xl:w-[248px]">
      <Link href="/for-you" className="flex h-12 items-center justify-center rounded-sm lg:justify-start lg:pl-2.5" aria-label="Quad, Dashboard">
        <span className="lg:hidden">
          <QuadMark size={22} title={null} />
        </span>
        <span className="hidden lg:inline-flex">
          <QuadLockup mark={22} />
        </span>
      </Link>
      <Tooltip label="Search clubs" side="right" className="mt-2 flex w-full lg:hidden">
        <button type="button" onClick={onSearch} aria-label="Search clubs" className="flex h-[34px] w-full items-center justify-center rounded-sm border border-rule bg-surface text-ink-3">
          <Search size={16} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </Tooltip>
      <button
        type="button"
        onClick={onSearch}
        className="mt-2 hidden h-[34px] w-full items-center gap-2 rounded-sm border border-rule bg-surface px-2.5 text-[14px] text-ink-4 hover:border-rule-strong lg:flex"
      >
        <Search size={16} strokeWidth={1.75} className="text-ink-3" aria-hidden="true" />
        Search clubs
        <Kbd className="ml-auto">{isMac ? "⌘K" : "Ctrl K"}</Kbd>
      </button>
      <ul className="mt-4 flex flex-col gap-0.5">
        {NAV.map((n) =>
          navItem(
            n.href,
            n.label,
            n.icon,
            n.key ? <CountBadge value={counts[n.key] as number} gold={n.key === "upcoming48h"} /> : null,
            n.key ? <CountBadge value={counts[n.key] as number} gold={n.key === "upcoming48h"} collapsed /> : null,
            n.key === "tracker" && counts.overdueReminder,
          ),
        )}
        {user.isAdmin && (
          <>
            <li aria-hidden="true" className="my-3 h-px bg-rule" />
            {navItem("/club", "Club workspace", ClipboardList, null, null)}
            {navItem("/admin", "Admin", Shield, null, null)}
          </>
        )}
      </ul>
      <div className="mt-auto flex flex-col gap-0.5">
        <Tooltip label="Help & feedback" side="right" className="flex w-full lg:hidden">
          <button type="button" onClick={onHelp} aria-label="Help & feedback" className="flex h-[34px] w-full items-center justify-center rounded-sm text-ink-3 hover:bg-hover-tint">
            <LifeBuoy size={16} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </Tooltip>
        <button type="button" onClick={onHelp} className="hidden h-[34px] items-center gap-2.5 rounded-sm px-2.5 text-[14px] font-medium text-ink-2 hover:bg-hover-tint lg:flex">
          <LifeBuoy size={16} strokeWidth={1.75} className="text-ink-3" aria-hidden="true" />
          Help & feedback
        </button>
        <Menu
          label="Account"
          side="top"
          align="start"
          items={[
            { label: "Profile", onSelect: () => router.push("/profile"), icon: <UserRound size={16} strokeWidth={1.75} /> },
            { label: "FAQs", onSelect: () => router.push("/faqs"), icon: <CircleHelp size={16} strokeWidth={1.75} /> },
            { label: "Appearance", onSelect: () => router.push("/appearance"), icon: <SunMoon size={16} strokeWidth={1.75} /> },
            { label: "Settings", onSelect: () => router.push("/settings"), icon: <Settings size={16} strokeWidth={1.75} /> },
            ...(user.isAdmin ? [{ label: "Club workspace", onSelect: () => router.push("/club"), icon: <ClipboardList size={16} strokeWidth={1.75} /> }] : []),
            { type: "divider" },
            {
              label: "Sign out",
              icon: <LogOut size={16} strokeWidth={1.75} />,
              onSelect: async () => {
                await signOut();
                window.location.assign("/");
              },
            },
          ]}
          trigger={(p) => (
            <button
              {...p}
              type="button"
              aria-label="Account menu"
              className="flex h-10 w-full items-center justify-center gap-2.5 rounded-sm px-1 text-[14px] font-medium text-ink-2 hover:bg-hover-tint lg:justify-start lg:px-2"
            >
              <Avatar name={user.name} email={user.email} src={user.avatarUrl} size={24} />
              <span className="hidden min-w-0 flex-1 truncate text-left lg:inline">{user.name ?? user.email}</span>
              <ChevronUp size={14} strokeWidth={1.75} className="hidden text-ink-3 lg:inline" aria-hidden="true" />
            </button>
          )}
        />
      </div>
    </nav>
  );
}

const PAGE_TITLES: Record<string, string> = {
  "/for-you": "Dashboard",
  "/explore": "Explore",
  "/applications": "Applicant Portal",
  "/saved": "Saved",
  "/tracker": "Tracker",
  "/calendar": "Calendar",
  "/posts": "Posts",
  "/documents": "Documents",
  "/profile": "Profile",
  "/faqs": "FAQs",
  "/appearance": "Appearance",
  "/settings": "Settings",
  "/admin": "Admin",
};

/** Breadcrumb for nested pages; portal target for pages to set their own crumb. */
export const BreadcrumbCtx = createContext<{ set: (c: ReactNode) => void }>({ set: () => undefined });

export function SyncStatusPill({ sync }: { sync: SyncInfo }) {
  const now = useNow();
  if (!sync.connected) return null;
  if (sync.status === "error") {
    return (
      <Link href="/settings#calendar" className="flex items-center gap-1.5 rounded-sm px-2 py-1 text-[13px] font-medium text-danger-700 hover:bg-danger-100">
        <AlertCircle size={14} strokeWidth={1.75} aria-hidden="true" />
        Sync issue
      </Link>
    );
  }
  return (
    <Link href="/settings#calendar" className="flex items-center gap-1.5 rounded-sm px-2 py-1 text-ink-3 hover:bg-hover-tint">
      <RefreshCw size={14} strokeWidth={1.75} aria-hidden="true" />
      <span className="meta">{sync.lastSyncedAt && now ? `Synced ${relativeTime(sync.lastSyncedAt, now)}` : "Google Calendar"}</span>
    </Link>
  );
}

function TopBar({ scrolled, sync, onSearch, user }: { scrolled: boolean; sync: SyncInfo; onSearch: () => void; user: { name: string | null; email: string; avatarUrl: string | null; isAdmin: boolean } }) {
  const path = usePathname();
  const search = useSearchParams();
  const router = useRouter();
  const top = "/" + (path.split("/")[1] ?? "");
  const isClub = path.startsWith("/clubs/");
  const crumbSource = isClub ? (search.get("from") ?? "Explore") : null;
  const crumbHref = crumbSource ? (`/${crumbSource.toLowerCase().replace(" ", "-")}` as string) : null;
  const nestedAdmin = path.startsWith("/admin/");
  return (
    <header className={cn("sticky top-0 z-20 flex h-14 items-center gap-3 bg-paper px-4 md:px-6 lg:px-8 xl:px-10", scrolled && "border-b border-rule")}>
      <Link href="/for-you" className="md:hidden" aria-label="Quad, Dashboard">
        <QuadMark size={22} title={null} />
      </Link>
      <div className="min-w-0 flex-1">
        <p className="h2 truncate text-center md:hidden">{isClub ? (crumbSource ?? "Explore") : PAGE_TITLES[top] ?? ""}</p>
        {(isClub || nestedAdmin) && (
          <nav aria-label="Breadcrumb" className="hidden md:block">
            <ol className="flex items-center gap-1.5 text-[14px] text-ink-3">
              <li>
                <Link href={isClub ? crumbHref! : "/admin"} className="hover:text-ink">
                  {isClub ? crumbSource : "Admin"}
                </Link>
              </li>
              <li aria-hidden="true">/</li>
              <li id="breadcrumb-current" className="truncate font-medium text-ink" aria-current="page" />
            </ol>
          </nav>
        )}
      </div>
      <div className="hidden md:block">
        <SyncStatusPill sync={sync} />
      </div>
      <div className="flex items-center gap-1 md:hidden">
        <button type="button" onClick={onSearch} aria-label="Search" className="inline-flex size-11 items-center justify-center text-ink-3">
          <Search size={20} strokeWidth={1.75} aria-hidden="true" />
        </button>
        <Menu
          label="Account"
          items={[
            { label: "Profile", onSelect: () => router.push("/profile"), icon: <UserRound size={16} strokeWidth={1.75} /> },
            { label: "FAQs", onSelect: () => router.push("/faqs"), icon: <CircleHelp size={16} strokeWidth={1.75} /> },
            { label: "Appearance", onSelect: () => router.push("/appearance"), icon: <SunMoon size={16} strokeWidth={1.75} /> },
            { label: "Settings", onSelect: () => router.push("/settings"), icon: <Settings size={16} strokeWidth={1.75} /> },
            ...(user.isAdmin ? [{ label: "Club workspace", onSelect: () => router.push("/club"), icon: <ClipboardList size={16} strokeWidth={1.75} /> }] : []),
            ...(user.isAdmin ? [{ label: "Admin", onSelect: () => router.push("/admin") }] : []),
            { type: "divider" as const },
            {
              label: "Sign out",
              icon: <LogOut size={16} strokeWidth={1.75} />,
              onSelect: async () => {
                await signOut();
                window.location.assign("/");
              },
            },
          ]}
          trigger={(p) => (
            <button {...p} type="button" aria-label="Account menu" className="inline-flex size-11 items-center justify-center">
              <Avatar name={user.name} email={user.email} src={user.avatarUrl} size={24} />
            </button>
          )}
        />
      </div>
    </header>
  );
}

function TabBar({ counts }: { counts: ShellCounts }) {
  const path = usePathname();
  const search = useSearchParams();
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 flex border-t border-rule bg-surface safe-bottom md:hidden">
      {NAV.map((n) => {
        const active = isActive(path, n.href, search.get("from"));
        const v = n.key ? (counts[n.key] as number) : 0;
        return (
          <Link
            key={n.href}
            href={n.href}
            aria-current={active ? "page" : undefined}
            className={cn("relative flex h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium", active ? "text-blue-700" : "text-ink-3")}
          >
            {active && <span aria-hidden="true" className="absolute top-0 h-0.5 w-9 bg-blue-600" />}
            <span className="relative">
              <n.icon size={20} strokeWidth={1.75} aria-hidden="true" />
              {v > 0 && <span aria-hidden="true" className={cn("absolute -right-1 -top-0.5 size-1.5 rounded-[999px]", n.key === "upcoming48h" ? "bg-gold-500" : "bg-blue-600")} />}
            </span>
            {n.shortLabel ?? n.label}
          </Link>
        );
      })}
    </nav>
  );
}

/** Sets the breadcrumb's current label (club name) from a page. */
export function BreadcrumbLabel({ label }: { label: string }) {
  useEffect(() => {
    const el = document.getElementById("breadcrumb-current");
    if (el) el.textContent = label;
  }, [label]);
  return null;
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  ["/for-you", "For you", "⌂"],
  ["/explore", "Explore", "⌕"],
  ["/saved", "My list", "＋"],
  ["/tracker", "Applications", "▤"],
  ["/calendar", "Calendar", "▦"],
];

export function AppFrame({ children, title }: { children: React.ReactNode; title: string }) {
  const path = usePathname();
  return <div className="workspace-frame">
    <aside className="workspace-sidebar">
      <Link href="/" className="workspace-brand">quad<span>.</span></Link>
      <span className="workspace-campus">UCLA · STUDENT CLUBS</span>
      <nav aria-label="Workspace navigation">{items.map(([href, label, icon]) => <Link href={href} key={href} className={path === href ? "active" : ""}><span aria-hidden="true">{icon}</span>{label}</Link>)}</nav>
      <div className="workspace-sidebar-bottom"><Link href="/profile">Profile</Link><Link href="/settings">Settings</Link><Link href="/privacy">Privacy</Link></div>
    </aside>
    <div className="workspace-main"><header className="workspace-topbar"><span>{title}</span><Link href="/profile">Account <span aria-hidden="true">↗</span></Link></header><main className="workspace-content">{children}</main></div>
    <nav className="workspace-mobile-nav" aria-label="Mobile navigation">{items.map(([href, label, icon]) => <Link href={href} key={href} className={path === href ? "active" : ""}><span aria-hidden="true">{icon}</span>{label}</Link>)}</nav>
  </div>;
}

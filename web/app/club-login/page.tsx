import Link from "next/link";
import { QuadLockup } from "@/components/brand/QuadMark";

export default function ClubLoginPage() {
  return <main className="login-page"><header className="public-header"><Link href="/" aria-label="Quad home"><QuadLockup size={26} /></Link><Link className="button-secondary" href="/login">Student sign-in</Link></header><section className="login-panel"><p className="eyebrow">CLUB OFFICERS</p><h1>Club sign in</h1><p className="login-code-copy">Use your UCLA account to continue. Club application access is enabled for officers assigned to a club by Quad.</p><Link className="button-primary" href="/login?next=%2Fclub-dashboard">Continue to club sign in →</Link><p className="login-config">Your account needs club officer access before applicants can be viewed.</p></section><footer className="public-footer"><span>© 2026 Quad</span><Link href="/privacy">Privacy</Link></footer></main>;
}

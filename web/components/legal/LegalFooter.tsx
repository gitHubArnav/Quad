import Link from "next/link";

const links = [
  ["/terms", "Terms of Service"],
  ["/privacy", "Privacy Policy"],
  ["/acceptable-use", "Acceptable Use Policy"],
  ["/disclaimer", "Disclaimer"],
] as const;

export function LegalFooter() {
  return (
    <footer className="border-t border-rule bg-paper px-4 py-6 text-[12px] leading-5 text-ink-3 md:px-6 lg:px-8">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-4">
        <nav aria-label="Legal" className="flex flex-wrap gap-x-5 gap-y-2">
          {links.map(([href, label]) => (
            <Link key={href} href={href} className="underline-offset-4 hover:text-ink hover:underline">
              {label}
            </Link>
          ))}
          <a href="mailto:quad.ucla@gmail.com" className="underline-offset-4 hover:text-ink hover:underline">
            quad.ucla@gmail.com
          </a>
        </nav>
        <div className="flex flex-col gap-1 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-x-6">
          <p>© 2027 Quad. An independent student project by Krishiv Jaiswal and Arnav Tiwari.</p>
          <p>Quad is an independent student project and is not affiliated with or endorsed by UCLA.</p>
        </div>
      </div>
    </footer>
  );
}

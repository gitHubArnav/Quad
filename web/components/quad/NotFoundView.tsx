"use client";
import Link from "next/link";
import { Button, buttonClass } from "@/components/ui/Button";
import { useShell } from "@/components/shell/AppShell";

/** Designed 404 (Part 8.8 / 8.17). "Search clubs" opens the palette inside the app shell. */
export function NotFoundView({ title, line }: { title: string; line: string }) {
  const shell = useShell();
  return (
    <div className="mx-auto flex max-w-[480px] flex-col items-start px-4 py-24">
      <h1 className="display-m" tabIndex={-1}>
        {title}
      </h1>
      <p className="mt-2 text-[15px] text-ink-2">{line}</p>
      <div className="mt-6 flex gap-2">
        {shell.inShell ? (
          <Button variant="primary" onClick={() => shell.openPalette()}>
            Search clubs
          </Button>
        ) : (
          <Link href="/explore" className={buttonClass("primary")}>
            Search clubs
          </Link>
        )}
        <Link href="/explore" className={buttonClass("ghost")}>
          Explore
        </Link>
      </div>
    </div>
  );
}

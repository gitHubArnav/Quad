"use client";
import Link from "next/link";
import { useEffect } from "react";
import { Button, buttonClass } from "@/components/ui/Button";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") console.error(error);
  }, [error]);
  return (
    <div className="mx-auto flex max-w-[480px] flex-col items-start px-4 py-24">
      <h1 className="display-s" tabIndex={-1}>
        Something went wrong
      </h1>
      <div className="mt-6 flex gap-2">
        <Button variant="primary" onClick={reset}>
          Try again
        </Button>
        <Link href="/for-you" className={buttonClass("ghost")}>
          Go to Dashboard
        </Link>
      </div>
    </div>
  );
}

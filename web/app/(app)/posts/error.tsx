"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/Button";

export default function PostsError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error("Posts page failed to load", error); }, [error]);
  return <main className="mx-auto w-full max-w-2xl px-4 py-12 md:px-6"><h1 className="h1">Updates couldn’t load</h1><p className="mt-3 text-[14px] leading-6 text-ink-3">Try again in a moment.</p><Button className="mt-5" variant="secondary" onClick={reset}>Try again</Button></main>;
}

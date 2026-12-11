"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Old single-page anchors (#explore, #calendar, #applications) → new routes. */
export function LegacyHashRedirect({ signedIn }: { signedIn: boolean }) {
  const router = useRouter();
  useEffect(() => {
    const hash = window.location.hash;
    if (hash === "#explore") router.replace("/explore");
    else if (hash === "#calendar") router.replace("/calendar");
    else if (hash === "#applications") router.replace(signedIn ? "/saved" : "/login?next=/saved");
  }, [router, signedIn]);
  return null;
}

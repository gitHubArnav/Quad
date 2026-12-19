"use client";
import { Check } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button, buttonClass } from "@/components/ui/Button";
import { Popover } from "@/components/ui/Menu";
import type { ClubSummary } from "@/lib/types";
import { useUserState } from "./UserState";

type ClubRef = Pick<ClubSummary, "id" | "name">;

function SignInPanel({ close }: { close: () => void }) {
  const path = usePathname();
  return (
    <div className="w-[260px] p-4">
      <p className="text-[14px] leading-5 text-ink-2">Sign in to track clubs.</p>
      <div className="mt-3 flex gap-2">
        <Link href={`/login?next=${encodeURIComponent(path)}`} className={buttonClass("primary", "sm")}>
          Sign in
        </Link>
        <Button variant="ghost" size="sm" onClick={close}>
          Not now
        </Button>
      </div>
    </div>
  );
}

/** Track / Tracking button for application-based clubs. */
export function TrackButton({ club, className, size = "sm", variant = "secondary" }: { club: ClubRef; className?: string; size?: "sm" | "md" | "lg"; variant?: "secondary" | "primary" }) {
  const state = useUserState();
  const tracked = state.tracked.has(club.id);
  if (tracked) {
    return (
      <Link
        href={`/tracker?entry=${state.tracked.get(club.id)!.entryId}`}
        onClick={(e) => e.stopPropagation()}
        className={buttonClass("secondary", size, className)}
      >
        <Check size={14} strokeWidth={2} aria-hidden="true" />
        Tracking
      </Link>
    );
  }
  if (!state.signedIn) {
    return (
      <Popover
        label="Sign in to track"
        align="end"
        trigger={(p) => (
          <button
            {...p}
            type="button"
            className={buttonClass(variant, size, className)}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              p.onClick();
            }}
          >
            Track
          </button>
        )}
      >
        {(close) => <SignInPanel close={close} />}
      </Popover>
    );
  }
  return (
    <button
      type="button"
      data-shortcut="track"
      className={buttonClass(variant, size, className)}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        void state.track(club);
      }}
    >
      Track
    </button>
  );
}

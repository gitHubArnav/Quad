"use client";
import { Check } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { usePathname } from "next/navigation";
import { Button, buttonClass } from "@/components/ui/Button";
import { Popover } from "@/components/ui/Menu";
import { ConfirmDialog } from "@/components/ui/Dialog";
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
  const [confirm, setConfirm] = useState(false);
  const tracked = state.tracked.has(club.id);
  if (tracked) {
    const trackedInfo = state.tracked.get(club.id);
    if (trackedInfo?.applicationSubmitted) {
      return (
        <button type="button" aria-pressed="true" aria-label={`${club.name} application submitted; its stage is updated by the club`} disabled
          className={buttonClass("secondary", size, `border-success-700 bg-success-100 text-success-700 ${className ?? ""}`)}>
          <Check size={14} strokeWidth={2} aria-hidden="true" /> Applied
        </button>
      );
    }
    return (
      <>
        <button type="button" aria-pressed="true" aria-label={`Stop tracking ${club.name}`} disabled={state.tracked.get(club.id)?.entryId === "pending"}
          className={buttonClass("secondary", size, `border-success-700 bg-success-100 text-success-700 hover:bg-success-100 ${className ?? ""}`)}
          onClick={(e) => { e.preventDefault(); e.stopPropagation(); setConfirm(true); }}>
          <Check size={14} strokeWidth={2} aria-hidden="true" /> Tracking
        </button>
        <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} title="Stop tracking this club?"
          confirmLabel="Stop tracking" danger
          onConfirm={() => { setConfirm(false); state.untrack(club); }} />
      </>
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

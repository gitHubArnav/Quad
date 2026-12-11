"use client";
import { Bookmark, BookmarkCheck, Check } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Button, buttonClass } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { Popover } from "@/components/ui/Menu";
import { Tooltip } from "@/components/ui/Tooltip";
import { cn } from "@/lib/cn";
import type { ClubSummary } from "@/lib/types";
import { useUserState } from "./UserState";

type ClubRef = Pick<ClubSummary, "id" | "name" | "selectivity">;

function SignInPanel({ close }: { close: () => void }) {
  const path = usePathname();
  return (
    <div className="w-[260px] p-4">
      <p className="text-[14px] leading-5 text-ink-2">Sign in to save clubs.</p>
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

/** Bookmark toggle. Signed out: sign-in popover. Unsaving a tracked club asks first (Part 10.1). */
export function SaveButton({ club, size = "md", className }: { club: ClubRef; size?: "sm" | "md"; className?: string }) {
  const state = useUserState();
  const [confirm, setConfirm] = useState(false);
  const saved = state.saved.has(club.id);
  const label = saved ? `Remove ${club.name} from saved` : `Save ${club.name}`;
  const iconSize = 16;
  const btnClass = cn(
    "inline-flex shrink-0 items-center justify-center rounded-sm transition-colors hover:bg-hover-tint touch-target",
    size === "md" ? "size-8" : "size-7",
    saved ? "text-blue-600" : "text-ink-3 hover:text-ink",
    className,
  );
  if (!state.signedIn) {
    return (
      <Popover
        label="Sign in to save"
        align="end"
        trigger={(p) => (
          <button
            {...p}
            type="button"
            aria-label={label}
            className={btnClass}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              p.onClick();
            }}
          >
            <Bookmark size={iconSize} strokeWidth={1.75} aria-hidden="true" />
          </button>
        )}
      >
        {(close) => <SignInPanel close={close} />}
      </Popover>
    );
  }
  return (
    <>
      <Tooltip label={saved ? "Saved" : "Save"}>
        <button
          type="button"
          aria-label={label}
          aria-pressed={saved}
          data-shortcut="save"
          className={btnClass}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (!saved) state.save(club);
            else if (state.tracked.has(club.id)) setConfirm(true);
            else state.unsave(club);
          }}
        >
          {saved ? <BookmarkCheck size={iconSize} strokeWidth={1.75} aria-hidden="true" /> : <Bookmark size={iconSize} strokeWidth={1.75} aria-hidden="true" />}
        </button>
      </Tooltip>
      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Also stop tracking?"
        body="Notes and reminders will be deleted."
        confirmLabel="Stop tracking"
        danger
        onConfirm={() => {
          setConfirm(false);
          state.unsave(club, { stopTracking: true });
        }}
      />
    </>
  );
}

/** Track / Tracking button. Unknown selectivity asks "Track as" Applying / Joining. */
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
  if (club.selectivity === "unknown") {
    return (
      <Popover
        label="Track as"
        align="end"
        trigger={(p) => (
          <button
            {...p}
            type="button"
            data-shortcut="track"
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
        {(close) => (
          <div className="w-[200px] p-1" onClick={(e) => e.stopPropagation()}>
            <p className="eyebrow px-2.5 pb-1 pt-2 text-ink-3">Track as</p>
            {(
              [
                ["application", "Applying"],
                ["open", "Joining"],
              ] as const
            ).map(([p, label]) => (
              <button
                key={p}
                type="button"
                className="flex h-[34px] w-full items-center rounded-sm px-2.5 text-left text-[14px] text-ink-2 hover:bg-hover-tint"
                onClick={() => {
                  close();
                  void state.track(club, p);
                }}
              >
                {label}
              </button>
            ))}
          </div>
        )}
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

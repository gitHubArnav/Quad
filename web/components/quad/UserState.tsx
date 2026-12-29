"use client";
import { createContext, useCallback, useContext, useMemo, useOptimistic, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { saveClub, unsaveClub, dismissClub, undismissClub } from "@/app/(app)/actions/clubs";
import { trackClub, untrackClub } from "@/app/(app)/actions/tracker";
import { usesQuadApplicantPortal } from "@/lib/application-clubs";
import { useToast } from "@/components/ui/Toast";
import type { ClubSummary, Pipeline, TrackerStatus } from "@/lib/types";

export type TrackedInfo = { entryId: string; status: TrackerStatus; pipeline: Pipeline; resultOutcome: string | null; applicationSubmitted: boolean };

export type UserStateValue = {
  signedIn: boolean;
  isAdmin: boolean;
  saved: Set<string>;
  tracked: Map<string, TrackedInfo>;
  dismissed: Set<string>;
  googleConnected: boolean;
  save: (club: Pick<ClubSummary, "id" | "name">, opts?: { silent?: boolean }) => void;
  unsave: (club: Pick<ClubSummary, "id" | "name">, opts?: { stopTracking?: boolean }) => void;
  track: (club: Pick<ClubSummary, "id" | "name">) => Promise<string | null>;
  untrack: (club: Pick<ClubSummary, "id" | "name">) => void;
  dismiss: (club: Pick<ClubSummary, "id" | "name">) => void;
};

const Ctx = createContext<UserStateValue | null>(null);

export function useUserState(): UserStateValue {
  const v = useContext(Ctx);
  if (!v) throw new Error("useUserState outside provider");
  return v;
}

type Action =
  | { type: "save"; id: string }
  | { type: "unsave"; id: string; stopTracking?: boolean }
  | { type: "track"; id: string; pipeline: Pipeline }
  | { type: "untrack"; id: string }
  | { type: "dismiss"; id: string };

type State = { saved: Set<string>; tracked: Map<string, TrackedInfo>; dismissed: Set<string> };

function reducer(state: State, a: Action): State {
  const saved = new Set(state.saved);
  const tracked = new Map(state.tracked);
  const dismissed = new Set(state.dismissed);
  if (a.type === "save") saved.add(a.id);
  if (a.type === "unsave") {
    saved.delete(a.id);
    if (a.stopTracking) tracked.delete(a.id);
  }
  if (a.type === "track") {
    saved.add(a.id);
    if (!tracked.has(a.id)) tracked.set(a.id, { entryId: "pending", status: "interested", pipeline: a.pipeline, resultOutcome: null, applicationSubmitted: false });
  }
  if (a.type === "untrack") tracked.delete(a.id);
  if (a.type === "dismiss") dismissed.add(a.id);
  return { saved, tracked, dismissed };
}

/**
 * Saved / tracked / dismissed state for the signed-in user with optimistic updates
 * (React 19 useOptimistic). Failures roll back and toast the club name (Part 9.1).
 */
export function UserStateProvider({
  signedIn,
  isAdmin = false,
  initialSaved,
  initialTracked,
  initialDismissed,
  googleConnected = false,
  children,
}: {
  signedIn: boolean;
  isAdmin?: boolean;
  initialSaved: string[];
  initialTracked: [string, TrackedInfo][];
  initialDismissed: string[];
  googleConnected?: boolean;
  children: ReactNode;
}) {
  const toast = useToast();
  const router = useRouter();
  const base = useMemo<State>(
    () => ({ saved: new Set(initialSaved), tracked: new Map(initialTracked), dismissed: new Set(initialDismissed) }),
    [initialSaved, initialTracked, initialDismissed],
  );
  const [state, apply] = useOptimistic(base, reducer);
  const [, startTransition] = useTransition();

  const run = useCallback(
    (action: Action, call: () => Promise<{ ok: boolean; error?: string }>, failMessage: string, after?: () => void) => {
      startTransition(async () => {
        apply(action);
        const res = await call();
        if (!res.ok) {
          toast({ message: failMessage, tone: "error" });
          router.refresh();
        } else after?.();
      });
    },
    [apply, toast, router],
  );

  const save = useCallback<UserStateValue["save"]>(
    (club, opts) =>
      run({ type: "save", id: club.id }, () => saveClub(club.id), `Couldn't save ${club.name}. Try again.`, () => {
        if (!opts?.silent) {
          toast({
            message: `Saved ${club.name}`,
            action: { label: "Undo", onClick: () => run({ type: "unsave", id: club.id }, () => unsaveClub(club.id), `Couldn't update ${club.name}. Try again.`) },
          });
        }
      }),
    [run, toast],
  );

  const unsave = useCallback<UserStateValue["unsave"]>(
    (club, opts) =>
      run(
        { type: "unsave", id: club.id, stopTracking: opts?.stopTracking },
        () => unsaveClub(club.id, opts?.stopTracking),
        `Couldn't update ${club.name}. Try again.`,
        () => {
          if (!opts?.stopTracking) {
            toast({
              message: `Removed ${club.name}`,
              action: { label: "Undo", onClick: () => run({ type: "save", id: club.id }, () => saveClub(club.id), `Couldn't save ${club.name}. Try again.`) },
            });
          }
        },
      ),
    [run, toast],
  );

  const track = useCallback<UserStateValue["track"]>(
    (club) =>
      new Promise((resolve) => {
        startTransition(async () => {
          apply({ type: "track", id: club.id, pipeline: usesQuadApplicantPortal(club.name) ? "application" : "open" });
          const res = await trackClub({ clubId: club.id });
          if (!res.ok) {
            toast({ message: `Couldn't track ${club.name}. Try again.`, tone: "error" });
            router.refresh();
            resolve(null);
          } else {
            toast({ message: `Tracking ${club.name}` });
            resolve(res.data.entryId);
          }
        });
      }),
    [apply, toast, router],
  );

  const untrack = useCallback<UserStateValue["untrack"]>((club) => {
    const entry = state.tracked.get(club.id);
    if (!entry || entry.entryId === "pending") return;
    if (entry.applicationSubmitted) {
      toast({ message: "Submitted applications stay in your tracker; the club controls stage updates.", tone: "error" });
      return;
    }
    run({ type: "untrack", id: club.id }, () => untrackClub(entry.entryId), `Couldn't stop tracking ${club.name}. Try again.`, () => {
      toast({ message: `Stopped tracking ${club.name}` });
      router.refresh();
    });
  }, [state.tracked, run, toast, router]);

  const dismiss = useCallback<UserStateValue["dismiss"]>(
    (club) =>
      run({ type: "dismiss", id: club.id }, () => dismissClub(club.id), `Couldn't hide ${club.name}. Try again.`, () =>
        toast({
          message: "Hidden. We'll show fewer like this.",
          action: { label: "Undo", onClick: () => startTransition(async () => void (await undismissClub(club.id))) },
        }),
      ),
    [run, toast],
  );

  const value = useMemo<UserStateValue>(
    () => ({ signedIn, isAdmin, googleConnected, ...state, save, unsave, track, untrack, dismiss }),
    [signedIn, isAdmin, googleConnected, state, save, unsave, track, untrack, dismiss],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Signed-out provider: everything empty; actions are never called (buttons prompt sign-in). */
export function SignedOutState({ children }: { children: ReactNode }) {
  return (
    <UserStateProvider signedIn={false} initialSaved={EMPTY} initialTracked={EMPTY_T} initialDismissed={EMPTY}>
      {children}
    </UserStateProvider>
  );
}
const EMPTY: string[] = [];
const EMPTY_T: [string, TrackedInfo][] = [];

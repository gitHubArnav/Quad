import { Suspense } from "react";
import { AppShell } from "@/components/shell/AppShell";
import { ClubIndexProvider, type PaletteClub } from "@/components/shell/ClubIndex";
import { PublicChrome } from "@/components/shell/PublicChrome";
import { SignedOutState, UserStateProvider, type TrackedInfo } from "@/components/quad/UserState";
import { getClubIndex } from "@/lib/data/clubs";
import { getGoogleStatus, getShellCounts } from "@/lib/data/shell";
import { getTrackerEntries, getUserClubs, getViewer } from "@/lib/data/user";
import { env, isGoogleConfigured } from "@/lib/env";
import { ShellSkeleton } from "./shell-skeleton";

async function paletteIndex(): Promise<PaletteClub[]> {
  const res = await getClubIndex();
  return res.ok ? res.clubs.map((c) => ({ id: c.id, slug: c.slug, name: c.name, category: c.category, tags: c.tags })) : [];
}

async function Shell({ children }: { children: React.ReactNode }) {
  const [viewer, index] = await Promise.all([getViewer(), paletteIndex()]);
  if (!viewer) {
    // Signed-out visitors on /explore and /clubs/[slug] get the public chrome.
    return (
      <ClubIndexProvider clubs={index}>
        <SignedOutState>
          <PublicChrome contactEmail={env.contactEmail}>{children}</PublicChrome>
        </SignedOutState>
      </ClubIndexProvider>
    );
  }
  const [userClubs, entries, counts, sync] = await Promise.all([getUserClubs(), getTrackerEntries(), getShellCounts(), getGoogleStatus(viewer.userId)]);
  const tracked: [string, TrackedInfo][] = entries.map((e) => [e.clubId, { entryId: e.id, status: e.status, pipeline: e.pipeline, resultOutcome: e.resultOutcome, applicationSubmitted: e.applicationSubmitted }]);
  return (
    <ClubIndexProvider clubs={index}>
      <UserStateProvider
        signedIn
        isAdmin={viewer.profile?.role === "admin"}
        initialSaved={userClubs.filter((c) => c.saved).map((c) => c.clubId)}
        initialTracked={tracked}
        initialDismissed={userClubs.filter((c) => c.dismissed).map((c) => c.clubId)}
        googleConnected={sync.connected}
      >
        <AppShell
          user={{ name: viewer.profile?.displayName ?? null, email: viewer.email, avatarUrl: viewer.profile?.avatarUrl ?? null, isAdmin: viewer.profile?.role === "admin" }}
          counts={counts}
          sync={{ connected: sync.connected, status: sync.status, lastSyncedAt: sync.lastSyncedAt }}
          googleConfigured={isGoogleConfigured()}
        >
          {children}
        </AppShell>
      </UserStateProvider>
    </ClubIndexProvider>
  );
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}

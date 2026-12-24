import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { UserStateProvider } from "@/components/quad/UserState";
import { getRecommendations } from "@/lib/data/recs";
import { getViewer } from "@/lib/data/user";
import { ClubCard } from "@/components/quad/ClubRow";
import { Skeleton } from "@/components/ui/Bits";
import type { Profile } from "@/lib/types";
import { OnboardingFlow } from "./onboarding-flow";

export const metadata: Metadata = { title: "Set up" };

async function WelcomeRecommendations({ profile }: { profile: Profile }) {
  const recs = (await getRecommendations(profile)).slice(0, 3);
  if (!recs.length) return null;
  return <div className="mt-10 grid gap-3 md:grid-cols-3">{recs.map((recommendation) => <ClubCard key={recommendation.club.id} club={recommendation.club} tier={recommendation.tier} from="Dashboard" />)}</div>;
}

async function Onboarding({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const viewer = await getViewer();
  if (!viewer) redirect("/login?next=/onboarding");
  if (!viewer.profile) redirect("/login");
  const sp = await searchParams;
  if (viewer.profile.onboardingCompletedAt && sp.edit !== "1" && sp.welcome !== "1") redirect("/for-you");
  const welcome = sp.welcome === "1" && Boolean(viewer.profile.onboardingCompletedAt);
  const edit = sp.edit === "1";
  return (
    <UserStateProvider signedIn initialSaved={[]} initialTracked={[]} initialDismissed={[]}>
      <OnboardingFlow
        profile={viewer.profile}
        email={viewer.email}
        welcome={welcome}
        edit={edit}
        welcomeRecs={welcome ? <Suspense fallback={<div className="mt-10 grid gap-3 md:grid-cols-3"><Skeleton className="h-44" /><Skeleton className="h-44" /><Skeleton className="h-44" /></div>}><WelcomeRecommendations profile={viewer.profile} /></Suspense> : undefined}
      />
    </UserStateProvider>
  );
}

export default function OnboardingPage({ searchParams }: PageProps<"/onboarding">) {
  return (
    <Suspense fallback={<div className="h-14 border-b border-rule" />}>
      <Onboarding searchParams={searchParams} />
    </Suspense>
  );
}

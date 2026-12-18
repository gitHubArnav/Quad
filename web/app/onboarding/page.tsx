import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { UserStateProvider } from "@/components/quad/UserState";
import { getMajorsList } from "@/lib/data/clubs";
import { getRecommendations } from "@/lib/data/recs";
import { getViewer } from "@/lib/data/user";
import { MAJORS } from "@/lib/taxonomy";
import { OnboardingFlow } from "./onboarding-flow";

export const metadata: Metadata = { title: "Set up" };

async function Onboarding({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const viewer = await getViewer();
  if (!viewer) redirect("/login?next=/onboarding");
  if (!viewer.profile) redirect("/login");
  const sp = await searchParams;
  if (viewer.profile.onboardingCompletedAt && sp.edit !== "1" && sp.welcome !== "1") redirect("/for-you");
  const welcome = sp.welcome === "1" && Boolean(viewer.profile.onboardingCompletedAt);
  const edit = sp.edit === "1";
  const majors = [...new Set([...(await getMajorsList()), ...MAJORS.map((m) => m.name)])].filter((m) => m !== "Undeclared").sort();
  const recs = welcome ? (await getRecommendations(viewer.profile)).slice(0, 3) : [];
  return (
    <UserStateProvider signedIn initialSaved={[]} initialTracked={[]} initialDismissed={[]}>
      <OnboardingFlow profile={viewer.profile} email={viewer.email} majors={majors} welcome={welcome} edit={edit} recs={recs} />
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

import type { Metadata } from "next";
import { Suspense } from "react";
import { getClubIndex, getMajorSaveSignals, getMajorsList } from "@/lib/data/clubs";
import { getViewer } from "@/lib/data/user";
import { scoreClub } from "@/lib/recommendations";
import { MAJORS } from "@/lib/taxonomy";
import { ExploreSkeleton, ExploreView } from "./explore-view";
import { ExploreError } from "./explore-error";

export const metadata: Metadata = { title: "Explore" };

async function ExploreData() {
  const [index, viewer, dbMajors, signals] = await Promise.all([getClubIndex(), getViewer(), getMajorsList(), getMajorSaveSignals()]);
  if (!index.ok) return <ExploreError notConfigured={index.reason === "not_configured"} />;
  const profile = viewer?.profile ?? null;
  const scores: Record<string, number> = {};
  if (profile) {
    for (const c of index.clubs) {
      scores[c.id] = scoreClub(
        {
          majors: profile.majors,
          interests: profile.interests,
          goals: profile.goals,
          hoursBucket: profile.hoursBucket,
          availableDays: profile.availableDays,
          clubTypePref: profile.clubTypePref,
          includeGrad: true,
        },
        c,
        { majorSaves: signals },
      ).score;
    }
  }
  const majors = [...new Set([...dbMajors, ...MAJORS.map((m) => m.name)])].filter((m) => m !== "Undeclared").sort();
  return (
    <ExploreView
      clubs={index.clubs}
      majors={majors}
      signedIn={Boolean(viewer)}
      profileMajor={profile?.majors[0] ?? null}
      excludeGradByDefault={!(profile?.year === "graduate" || profile?.includeGradClubs)}
      scores={scores}
    />
  );
}

export default function ExplorePage() {
  return (
    <Suspense fallback={<ExploreSkeleton />}>
      <ExploreData />
    </Suspense>
  );
}

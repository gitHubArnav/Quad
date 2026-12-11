import "server-only";
import { rankRecommendations, type Recommendation, type ScoringProfile } from "@/lib/recommendations";
import type { Profile } from "@/lib/types";
import { getClubIndex, getMajorSaveSignals } from "./clubs";
import { getTrackerEntries, getUserClubs } from "./user";

export function scoringProfile(p: Profile): ScoringProfile {
  return {
    majors: p.majors,
    interests: p.interests,
    goals: p.goals,
    hoursBucket: p.hoursBucket,
    availableDays: p.availableDays,
    clubTypePref: p.clubTypePref,
    includeGrad: p.includeGradClubs,
    isGraduate: p.year === "graduate",
  };
}

/**
 * Recommendations for the session user. Computed per request: scoring ~100–2,000 clubs is
 * cheap, and the inputs it depends on (club index, save signals) are already cached.
 */
export async function getRecommendations(profile: Profile, now = new Date()): Promise<Recommendation[]> {
  const [index, signals, userClubs, entries] = await Promise.all([getClubIndex(), getMajorSaveSignals(), getUserClubs(), getTrackerEntries()]);
  if (!index.ok) return [];
  return rankRecommendations(scoringProfile(profile), index.clubs, { majorSaves: signals }, {
    dismissed: new Set(userClubs.filter((c) => c.dismissed).map((c) => c.clubId)),
    tracked: new Set(entries.map((e) => e.clubId)),
    now,
  });
}

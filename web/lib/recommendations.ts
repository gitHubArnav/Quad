import { getRecruitmentStatus, type RecruitmentStatus } from "./recruitment";
import {
  HOURS_BUCKETS,
  INTEREST_CATEGORIES,
  INTEREST_LABELS,
  LIFESTYLE_INTERESTS,
  MAJOR_BY_NAME,
  TAG_INTERESTS,
  type InterestKey,
} from "./taxonomy";
import type { ClubSummary } from "./types";

export type ScoringProfile = {
  majors: string[];
  interests: string[];
  goals: string[];
  hoursBucket: string | null;
  availableDays: number[];
  clubTypePref: "application" | "open" | "both";
  includeGrad: boolean;
  isGraduate?: boolean;
};

export type ScoringClub = Pick<
  ClubSummary,
  "id" | "name" | "category" | "tags" | "majors" | "selectivity" | "commitmentMin" | "commitmentMax" | "meetingDays" | "memberType"
>;

/** majorSaves[clubId][major] = number of users with that major who saved the club. */
export type Signals = { majorSaves: Record<string, Record<string, number>> };

export type Score = { score: number; tier: 1 | 2 | 3 | 4; reasons: string[]; excluded: boolean };

export const SOCIAL_PROOF_THRESHOLD = 5;
const CAREER_CATEGORIES = new Set([
  "Finance", "Consulting", "Business", "Entrepreneurship", "Technology", "Engineering", "Pre-Med", "Pre-Law",
]);

export function tierFor(score: number): 1 | 2 | 3 | 4 {
  if (score >= 9) return 4;
  if (score >= 6) return 3;
  if (score >= 3) return 2;
  return 1;
}

export const TIER_LABEL: Record<number, string> = { 4: "Strong match", 3: "Good match", 2: "Some overlap", 1: "" };

/** Deterministic, explainable score (Part 10.3). Pure. */
export function scoreClub(profile: ScoringProfile, club: ScoringClub, signals: Signals): Score {
  const graduateOnly = club.memberType === "graduate";
  if (graduateOnly && !profile.includeGrad && !profile.isGraduate) {
    return { score: 0, tier: 1, reasons: [], excluded: true };
  }

  let score = 0;
  const interestReasons: string[] = [];
  const majorReasons: string[] = [];
  const availabilityReasons: string[] = [];
  const socialReasons: string[] = [];

  // Interest match: +3 per interest mapping to the category, +2 per interest mapping to a tag. Cap +9.
  let interestPoints = 0;
  const matchedInterestLabels: string[] = [];
  for (const interest of profile.interests as InterestKey[]) {
    const cats = INTEREST_CATEGORIES[interest] ?? [];
    let matched = false;
    if (cats.includes(club.category)) {
      interestPoints += 3;
      matched = true;
    } else if (club.tags.some((tag) => (TAG_INTERESTS[tag] ?? []).includes(interest))) {
      interestPoints += 2;
      matched = true;
    }
    if (matched) matchedInterestLabels.push(INTEREST_LABELS[interest] ?? interest);
  }
  interestPoints = Math.min(interestPoints, 9);
  score += interestPoints;
  if (matchedInterestLabels.length) interestReasons.push(`Matches ${matchedInterestLabels.slice(0, 2).join(", ")}`);

  // Major match: +3 if a user major is listed on the club, else +2 if a mapped category matches.
  const directMajor = profile.majors.find((m) => club.majors.includes(m));
  if (directMajor) {
    score += 3;
    majorReasons.push(`For ${directMajor} majors`);
  } else {
    const mapped = profile.majors.find((m) => MAJOR_BY_NAME.get(m)?.categories.includes(club.category));
    if (mapped) {
      score += 2;
      majorReasons.push(`Fits ${mapped}`);
    }
  }

  // Goal fit.
  const isLifestyle = club.tags.some((tag) => (TAG_INTERESTS[tag] ?? []).some((i) => LIFESTYLE_INTERESTS.has(i)));
  for (const goal of profile.goals) {
    if (goal === "career" && CAREER_CATEGORIES.has(club.category)) score += 2;
    if (goal === "giving_back" && club.tags.some((t) => t === "service" || t === "social_impact")) score += 2;
    if ((goal === "friends" || goal === "community") && club.selectivity === "open") score += 1;
    if (goal === "hobbies" && isLifestyle) score += 2;
  }

  // Availability fit.
  const bucket = HOURS_BUCKETS.find((b) => b.key === profile.hoursBucket);
  if (bucket && club.commitmentMax !== null && club.commitmentMin !== null) {
    if (club.commitmentMax <= bucket.max) {
      score += 1;
      const span = { lt3: "under 3", "3to5": "3–5", "6to10": "6–10", "10plus": "10+" }[bucket.key];
      availabilityReasons.push(`Fits your ${span} hrs/week`);
    }
    if (club.commitmentMin > bucket.max) score -= 2;
  }
  if (club.meetingDays.length > 0 && profile.availableDays.length > 0) {
    if (!club.meetingDays.some((d) => profile.availableDays.includes(d))) score -= 2;
  }

  // Club type preference.
  if (profile.clubTypePref === "application" && club.selectivity === "open") score -= 3;
  if (profile.clubTypePref === "open" && club.selectivity === "application") score -= 3;

  // Social proof.
  const saves = signals.majorSaves[club.id] ?? {};
  const popularMajor = profile.majors.find((m) => (saves[m] ?? 0) >= SOCIAL_PROOF_THRESHOLD);
  if (popularMajor) {
    score += 1;
    socialReasons.push(`Popular with ${popularMajor} majors`);
  }

  const reasons = [...interestReasons, ...majorReasons, ...availabilityReasons, ...socialReasons];
  return { score, tier: tierFor(score), reasons, excluded: false };
}

export type Recommendation = {
  club: ClubSummary;
  score: number;
  tier: 1 | 2 | 3 | 4;
  reasons: string[];
  status: RecruitmentStatus;
};

/** Rank clubs for For You. Excludes dismissed, tracked and graduate-only (unless allowed). */
export function rankRecommendations(
  profile: ScoringProfile,
  clubs: ClubSummary[],
  signals: Signals,
  opts: { dismissed: Set<string>; tracked: Set<string>; now?: Date; minTier?: number },
): Recommendation[] {
  const now = opts.now ?? new Date();
  const minTier = opts.minTier ?? 2;
  const out: Recommendation[] = [];
  for (const club of clubs) {
    if (opts.dismissed.has(club.id) || opts.tracked.has(club.id)) continue;
    const s = scoreClub(profile, club, signals);
    if (s.excluded || s.tier < minTier) continue;
    out.push({ club, score: s.score, tier: s.tier, reasons: s.reasons, status: getRecruitmentStatus(club, club.cycles, now) });
  }
  return out.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    const ad = a.status.sortDate ? new Date(a.status.sortDate).getTime() : Infinity;
    const bd = b.status.sortDate ? new Date(b.status.sortDate).getTime() : Infinity;
    if (ad !== bd) return ad - bd;
    return a.club.name.localeCompare(b.club.name);
  });
}

/** The WhyLine text: top two reasons joined by " · ". */
export function whyLine(reasons: string[]): string {
  return reasons.slice(0, 2).join(" · ");
}

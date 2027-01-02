import { getRecruitmentStatus, type RecruitmentStatus } from "./recruitment";
import {
  INTEREST_CATEGORIES,
  INTEREST_LABELS,
  MAJOR_BY_NAME,
  TAG_INTERESTS,
  type InterestKey,
} from "./taxonomy";
import type { ClubSummary } from "./types";

export type ScoringProfile = {
  majors: string[];
  interests: string[];
  goals: string[];
  availableDays: number[];
  includeGrad: boolean;
  isGraduate?: boolean;
};

export type ScoringClub = Pick<
  ClubSummary,
  "id" | "name" | "category" | "tags" | "majors" | "meetingDays" | "memberType"
>;

/** majorSaves[clubId][major] = number of users with that major who saved the club. */
export type Signals = { majorSaves: Record<string, Record<string, number>> };

export type Score = { score: number; tier: 1 | 2 | 3 | 4; reasons: string[]; excluded: boolean };

export const SOCIAL_PROOF_THRESHOLD = 5;
const CAREER_CATEGORIES = new Set([
  "Finance", "Consulting", "Business", "Entrepreneurship", "Technology", "Engineering", "Pre-Med", "Pre-Law",
]);
const HOBBY_TAGS = new Set(["sports", "music", "media", "dance", "outdoors", "food", "gaming", "film"]);
const SOCIAL_TAGS = new Set(["community", "cultural", "religious", "service", "lgbtq", "international", "social_impact", "sports", "music", "media", "dance", "outdoors", "food", "gaming"]);

function goalMatchesClub(goal: string, club: ScoringClub): boolean {
  const tags = new Set(club.tags);
  const name = club.name.toLowerCase();
  if (goal === "hands_on_projects") return ["project", "projects", "hands_on", "robotics", "hardware", "research", "design", "software", "engineering"].some((t) => tags.has(t)) || /project|robot|build|engineering/i.test(name);
  if (goal === "investing_trading") return ["investing", "quant", "real_estate", "venture"].some((t) => tags.has(t)) || /hedge|invest|trading/i.test(name);
  if (goal === "case_competitions") return ["case", "case_competition"].some((t) => tags.has(t)) || /case competition/i.test(name);
  if (goal === "networking_recruiting") return ["networking", "recruiting", "alumni", "professional_development"].some((t) => tags.has(t)) || /ascend|network|recruit/i.test(name);
  if (goal === "mentorship") return ["mentor", "mentorship", "mentoring", "alumni"].some((t) => tags.has(t)) || /mentor/i.test(name);
  if (goal === "professional_development" || goal === "career_development") return CAREER_CATEGORIES.has(club.category) || ["career", "internship", "professional_development", "recruiting"].some((t) => tags.has(t));
  if (goal === "social_community" || goal === "making_friends" || goal === "community") return [...tags].some((t) => SOCIAL_TAGS.has(t)) || /community|cultural|social|student association/i.test(name);
  if (goal === "giving_back") return ["service", "social_impact", "sustainability"].some((t) => tags.has(t)) || /180 degrees|pro bono|net impact|volunteer/i.test(name);
  if (goal === "exploring_hobbies") return [...tags].some((t) => HOBBY_TAGS.has(t)) || /sports|music|film|dance|outdoors|gaming/i.test(name);
  return false;
}

export function tierFor(score: number): 1 | 2 | 3 | 4 {
  if (score >= 9) return 4;
  if (score >= 6) return 3;
  if (score >= 3) return 2;
  return 1;
}


/** Deterministic, explainable score (Part 10.3). Pure. */
export function scoreClub(profile: ScoringProfile, club: ScoringClub, signals: Signals): Score {
  const graduateOnly = club.memberType === "graduate";
  if (graduateOnly && !profile.includeGrad && !profile.isGraduate) {
    return { score: 0, tier: 1, reasons: [], excluded: true };
  }

  let score = 0;
  const interestReasons: string[] = [];
  const majorReasons: string[] = [];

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
    majorReasons.push(`Matches ${directMajor}`);
  } else {
    const mapped = profile.majors.find((m) => MAJOR_BY_NAME.get(m)?.categories.includes(club.category));
    if (mapped) {
      score += 2;
    }
  }

  // Add a small match boost for each outcome the applicant wants from a club.
  score += Math.min(6, profile.goals.filter((goal) => goalMatchesClub(goal, club)).length * 2);

  // Availability fit.
  if (club.meetingDays.length > 0 && profile.availableDays.length > 0) {
    if (!club.meetingDays.some((d) => profile.availableDays.includes(d))) score -= 2;
  }

  // Club type preference.

  // Social proof.
  const saves = signals.majorSaves[club.id] ?? {};
  const popularMajor = profile.majors.find((m) => (saves[m] ?? 0) >= SOCIAL_PROOF_THRESHOLD);
  if (popularMajor) {
    score += 1;
  }

  const reasons = [...interestReasons, ...majorReasons];
  return { score, tier: tierFor(score), reasons, excluded: false };
}

export type Recommendation = {
  club: ClubSummary;
  score: number;
  tier: 1 | 2 | 3 | 4;
  reasons: string[];
  status: RecruitmentStatus;
};

/** Rank clubs for Dashboard. Excludes dismissed, tracked and graduate-only (unless allowed). */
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
    out.push({ club, score: s.score, tier: s.tier, reasons: s.reasons, status: getRecruitmentStatus(club.cycles, now, club.applicationsOpenOverride ?? null) });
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

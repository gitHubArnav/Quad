import { describe, expect, it } from "vitest";
import { rankRecommendations, scoreClub, tierFor, type ScoringProfile } from "@/lib/recommendations";
import type { ClubSummary } from "@/lib/types";

const profile: ScoringProfile = { majors: ["Economics"], interests: ["finance", "consulting", "data"], goals: ["career"], hoursBucket: "3to5", availableDays: [1, 2, 3, 4, 5], clubTypePref: "both", includeGrad: false };
const club = (o: Partial<ClubSummary>): ClubSummary => ({
  id: "c1", slug: "c", name: "Club", category: "Finance", tags: ["finance"], majors: [], memberType: "undergraduate", selectivity: "unknown",
  commitmentMin: null, commitmentMax: null, meetingDays: [], shortDescription: null, logoUrl: null, saveCount: 0, cycles: [], nextEventAt: null, ...o,
});

describe("scoreClub", () => {
  it("interest category +3, tag +2, career goal +2, mapped major +2", () => {
    const s = scoreClub(profile, club({ tags: ["finance", "quant"] }), { majorSaves: {} });
    // finance→Finance(+3), data→quant tag(+2), consulting no; major Economics→Finance(+2); career(+2)
    expect(s.score).toBe(9);
    expect(s.tier).toBe(4);
    expect(s.reasons[0]).toBe("Matches Finance, Data");
  });
  it("caps interest points at 9", () => {
    const p = { ...profile, interests: ["finance", "consulting", "data", "entrepreneurship", "marketing"] };
    const s = scoreClub(p, club({ category: "Business", tags: ["business", "finance", "consulting", "data"] }), { majorSaves: {} });
    expect(s.score).toBeLessThanOrEqual(9 + 2 + 2);
  });
  it("direct major +3", () => expect(scoreClub({ ...profile, interests: [], goals: [] }, club({ majors: ["Economics"] }), { majorSaves: {} }).score).toBe(3));
  it("availability -2 when min exceeds bucket", () => expect(scoreClub({ ...profile, interests: [], goals: [], majors: [] }, club({ commitmentMin: 8, commitmentMax: 10 }), { majorSaves: {} }).score).toBe(-2));
  it("club type preference -3", () => expect(scoreClub({ ...profile, interests: [], goals: [], majors: [], clubTypePref: "application" }, club({ selectivity: "open" }), { majorSaves: {} }).score).toBe(-3));
  it("graduate-only excluded for undergrads", () => expect(scoreClub(profile, club({ memberType: "graduate" }), { majorSaves: {} }).excluded).toBe(true));
  it("social proof needs 5 saves", () => {
    expect(scoreClub(profile, club({}), { majorSaves: { c1: { Economics: 4 } } }).reasons).not.toContain("Popular with Economics majors");
    expect(scoreClub(profile, club({}), { majorSaves: { c1: { Economics: 5 } } }).reasons).toContain("Popular with Economics majors");
  });
  it("tiers", () => expect([tierFor(9), tierFor(6), tierFor(3), tierFor(2)]).toEqual([4, 3, 2, 1]));
  it("ranking excludes dismissed and tracked", () => {
    const r = rankRecommendations(profile, [club({ id: "a" }), club({ id: "b" }), club({ id: "c" })], { majorSaves: {} }, { dismissed: new Set(["a"]), tracked: new Set(["b"]) });
    expect(r.map((x) => x.club.id)).toEqual(["c"]);
  });
});

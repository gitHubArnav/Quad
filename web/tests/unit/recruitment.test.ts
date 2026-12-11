import { describe, expect, it } from "vitest";
import { getRecruitmentStatus, pickRelevantCycle } from "@/lib/recruitment";
import type { CycleSummary } from "@/lib/types";

const now = new Date("2027-01-10T20:00:00Z");
const cyc = (o: Partial<CycleSummary>): CycleSummary => ({ id: Math.random().toString(), term: "winter", year: 2027, opensAt: null, deadlineAt: null, decisionsAt: null, ...o });

describe("getRecruitmentStatus", () => {
  it("not listed without cycles", () => expect(getRecruitmentStatus({ selectivity: "unknown" }, [], now).kind).toBe("not_listed"));
  it("join anytime for open clubs", () => expect(getRecruitmentStatus({ selectivity: "open" }, [], now).kind).toBe("join_anytime"));
  it("open now between opens and deadline", () => {
    const s = getRecruitmentStatus({ selectivity: "application" }, [cyc({ opensAt: "2027-01-01T00:00:00Z", deadlineAt: "2027-01-16T07:59:00Z" })], now);
    expect(s.kind).toBe("open_now");
    expect(s.label).toBe("Open now · closes Jan 15");
  });
  it("open beats join anytime for open clubs", () =>
    expect(getRecruitmentStatus({ selectivity: "open" }, [cyc({ opensAt: "2027-01-01T00:00:00Z", deadlineAt: "2027-02-01T00:00:00Z" })], now).kind).toBe("open_now"));
  it("opens soon within 45 days", () => {
    const s = getRecruitmentStatus({ selectivity: "application" }, [cyc({ opensAt: "2027-02-01T18:00:00Z", deadlineAt: "2027-02-20T00:00:00Z" })], now);
    expect(s.kind).toBe("opens_soon");
    expect(s.label).toBe("Opens Feb 1");
  });
  it("boundary: exactly at deadline is not open", () =>
    expect(getRecruitmentStatus({ selectivity: "application" }, [cyc({ opensAt: "2027-01-01T00:00:00Z", deadlineAt: now.toISOString() })], now).kind).toBe("closed"));
  it("closed with future cycle beyond 45 days shows opening", () => {
    const s = getRecruitmentStatus({ selectivity: "application" }, [cyc({ opensAt: "2027-04-01T18:00:00Z", deadlineAt: "2027-04-20T00:00:00Z" })], now);
    expect(s.kind).toBe("closed");
    expect(s.label).toBe("Opens Apr 1");
  });
  it("closed for the term with past cycles only", () => {
    const s = getRecruitmentStatus({ selectivity: "application" }, [cyc({ opensAt: "2026-10-01T00:00:00Z", deadlineAt: "2026-10-15T00:00:00Z" })], now);
    expect(s.label).toBe("Closed for winter");
  });
  it("picks soonest future deadline among multiple cycles", () => {
    const a = cyc({ deadlineAt: "2027-03-01T00:00:00Z" });
    const b = cyc({ deadlineAt: "2027-02-01T00:00:00Z" });
    expect(pickRelevantCycle([a, b], now)).toBe(b);
  });
});

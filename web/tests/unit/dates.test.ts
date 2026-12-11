import { describe, expect, it } from "vitest";
import { countdown, dayKey, formatRange, fromZonedInputValue, monthGrid, toZonedInputValue, zonedTimeToUtc } from "@/lib/dates";

describe("dates", () => {
  it("month grid has 42 cells, Monday start", () => {
    const g = monthGrid(2027, 1);
    expect(g).toHaveLength(42);
    expect(g[0].key).toBe("2026-12-28");
    expect(g.find((c) => c.key === "2027-01-01")?.inMonth).toBe(true);
  });
  it("DST spring forward and fall back", () => {
    expect(zonedTimeToUtc(2027, 3, 14, 12).toISOString()).toBe("2027-03-14T19:00:00.000Z");
    expect(zonedTimeToUtc(2027, 3, 13, 12).toISOString()).toBe("2027-03-13T20:00:00.000Z");
    expect(zonedTimeToUtc(2026, 11, 1, 12).toISOString()).toBe("2026-11-01T20:00:00.000Z");
  });
  it("datetime-local round trip in Pacific", () => {
    const iso = fromZonedInputValue("2027-01-07T16:00")!;
    expect(iso).toBe("2027-01-08T00:00:00.000Z");
    expect(toZonedInputValue(iso)).toBe("2027-01-07T16:00");
    expect(dayKey(iso)).toBe("2027-01-07");
  });
  it("ranges", () => {
    expect(formatRange("2027-01-08T00:00:00Z", "2027-01-08T01:30:00Z")).toBe("4:00–5:30 PM");
  });
  it("countdown labels", () => {
    const now = new Date("2027-01-07T18:00:00Z"); // 10 AM PT
    expect(countdown("2027-01-07T17:00:00Z", now)).toEqual({ label: "Closed", tone: "passed" });
    expect(countdown("2027-01-08T00:00:00Z", now).label).toBe("6h left");
    expect(countdown("2027-01-08T07:30:00Z", now).label).toBe("Today");
    expect(countdown("2027-01-08T20:00:00Z", now).label).toBe("Tomorrow");
    expect(countdown("2027-01-10T20:00:00Z", now)).toEqual({ label: "3d left", tone: "normal" });
    expect(countdown("2027-01-20T20:00:00Z", now).tone).toBe("normal");
  });
});

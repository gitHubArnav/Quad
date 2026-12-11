import { describe, expect, it } from "vitest";
import { emailSchema, personalEventSchema, setStatusSchema, suggestionSchema } from "@/lib/validation";
import { EMAIL_RE } from "@/lib/env";

describe("validation", () => {
  it("accepts any valid email", () => {
    expect(emailSchema.safeParse("you@g.ucla.edu").success).toBe(true);
    expect(emailSchema.safeParse("x@gmail.com").success).toBe(true);
    expect(emailSchema.safeParse("not-an-email").success).toBe(false);
    expect(EMAIL_RE.test("A@EXAMPLE.COM")).toBe(true);
  });
  it("result requires an outcome", () => {
    const id = "00000000-0000-4000-8000-000000000000";
    expect(setStatusSchema.safeParse({ entryId: id, status: "result" }).success).toBe(false);
    expect(setStatusSchema.safeParse({ entryId: id, status: "result", outcome: "accepted" }).success).toBe(true);
  });
  it("personal event end after start", () => {
    const base = { title: "X", type: "personal", allDay: false, startsAt: "2027-01-01T10:00:00Z" };
    expect(personalEventSchema.safeParse({ ...base, endsAt: "2027-01-01T09:00:00Z" }).success).toBe(false);
    expect(personalEventSchema.safeParse({ ...base, endsAt: "2027-01-01T11:00:00Z" }).success).toBe(true);
  });
  it("suggestion details limit", () => {
    const id = "00000000-0000-4000-8000-000000000000";
    expect(suggestionSchema.safeParse({ clubId: id, field: "Other", details: "x".repeat(1001) }).success).toBe(false);
  });
});

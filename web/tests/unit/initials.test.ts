import { describe, expect, it } from "vitest";
import { clubInitials } from "@/components/quad/ClubBits";

describe("club initials", () => {
  it("matches spec examples", () => {
    expect(clubInitials("Bruin Asset Management")).toBe("BA");
    expect(clubInitials("TAMID Group at UCLA")).toBe("TA");
    expect(clubInitials("180 Degrees Consulting")).toBe("18");
    expect(clubInitials("ACM Teach LA")).toBe("AT");
  });
});

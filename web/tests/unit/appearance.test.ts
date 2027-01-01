import { describe, expect, it } from "vitest";
import { DEFAULT_APPEARANCE, parseAppearance, serializeAppearance } from "@/lib/appearance";

describe("appearance preferences", () => {
  it("defaults to IBM Plex Sans", () => {
    expect(parseAppearance().font).toBe("ibm-plex");
    expect(DEFAULT_APPEARANCE.font).toBe("ibm-plex");
  });
  it("preserves an explicitly saved font", () => {
    const saved = parseAppearance("light|quad|large");
    expect(serializeAppearance(saved)).toBe("light|quad|large");
  });
});

import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { decrypt, encrypt } from "@/lib/google/crypto";

const key = randomBytes(32).toString("base64");
describe("token encryption", () => {
  it("round trips", () => expect(decrypt(encrypt("refresh-token", key), key)).toBe("refresh-token"));
  it("detects tampering", () => {
    const c = Buffer.from(encrypt("secret", key), "base64");
    c[c.length - 1] ^= 1;
    expect(() => decrypt(c.toString("base64"), key)).toThrow();
  });
});

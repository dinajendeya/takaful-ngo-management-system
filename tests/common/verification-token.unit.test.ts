import { describe, expect, it } from "vitest";
import {
  generateVerificationToken,
  hashVerificationToken,
  isValidVerificationTokenFormat,
} from "../../src/common/utils/verification-token.js";

describe("verification token utilities", () => {
  it("generates 256-bit hexadecimal tokens", () => {
    const token = generateVerificationToken();
    expect(token).toMatch(/^[a-f0-9]{64}$/);
  });

  it("hashes tokens deterministically with SHA-256", () => {
    const token = generateVerificationToken();
    expect(hashVerificationToken(token)).toMatch(/^[a-f0-9]{64}$/);
    expect(hashVerificationToken(token)).toBe(hashVerificationToken(token));
  });

  it("validates only 64-character hexadecimal token formats", () => {
    expect(isValidVerificationTokenFormat("a".repeat(64))).toBe(true);
    expect(isValidVerificationTokenFormat("short")).toBe(false);
    expect(isValidVerificationTokenFormat("g".repeat(64))).toBe(false);
  });
});

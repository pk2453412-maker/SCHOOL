import { describe, expect, it } from "vitest";
import { validatePasswordStrength } from "./password.service";

describe("password policy", () => {
  it("allows long passphrases", () => {
    expect(() =>
      validatePasswordStrength("correct horse battery staple 2026"),
    ).not.toThrow();
  });

  it("rejects short and commonly used passwords", () => {
    expect(() => validatePasswordStrength("short")).toThrow(/12 characters/);
    expect(() => validatePasswordStrength("password123456")).toThrow(/commonly/);
  });
});

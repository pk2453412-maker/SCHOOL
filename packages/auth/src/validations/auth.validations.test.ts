import { describe, expect, it } from "vitest";
import {
  discoveryInputSchema,
  loginInputSchema,
  passwordPolicySchema,
} from "./auth.validations";

describe("authentication validation", () => {
  it("requires a school or platform login context", () => {
    expect(() =>
      loginInputSchema.parse({
        context: "school",
        schoolCode: "SUNRISE-DEMO",
        identifier: "student-001",
        password: "long-passphrase-2026",
      }),
    ).not.toThrow();
  });

  it("requires one discovery locator", () => {
    expect(() => discoveryInputSchema.parse({})).toThrow();
  });

  it("enforces the passphrase minimum", () => {
    expect(() => passwordPolicySchema.parse("short")).toThrow();
  });
});

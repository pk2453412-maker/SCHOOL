import { describe, expect, it } from "vitest";
import { canTransitionQaBug } from "./bug-workflow";

describe("QA bug workflow", () => {
  it("requires review and verification stages instead of allowing direct closure", () => {
    expect(canTransitionQaBug("NEW", "UNDER_REVIEW")).toBe(true);
    expect(canTransitionQaBug("UNDER_REVIEW", "CONFIRMED")).toBe(true);
    expect(canTransitionQaBug("IN_PROGRESS", "AWAITING_VERIFICATION")).toBe(true);
    expect(canTransitionQaBug("AWAITING_VERIFICATION", "RESOLVED")).toBe(true);
    expect(canTransitionQaBug("NEW", "RESOLVED")).toBe(false);
    expect(canTransitionQaBug("UNKNOWN", "RESOLVED")).toBe(false);
  });
});

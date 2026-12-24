import { describe, expect, it } from "vitest";
import { partnerReturnPath } from "./partner-return-path";

describe("partnerReturnPath", () => {
  it("keeps safe Add School and attributed school detail routes after sign-in", () => {
    expect(partnerReturnPath("/partner/leads/new")).toBe("/partner/leads/new");
    expect(partnerReturnPath("/partner/schools/11111111-1111-4111-8111-111111111111")).toBe("/partner/schools/11111111-1111-4111-8111-111111111111");
    expect(partnerReturnPath("/partner/referrals")).toBe("/partner/referrals");
    expect(partnerReturnPath("/partner/notifications")).toBe("/partner/notifications");
    expect(partnerReturnPath("/partner/targets")).toBe("/partner/targets");
    expect(partnerReturnPath("/partner/id-card")).toBe("/partner/id-card");
  });

  it("rejects non-partner and malformed route targets", () => {
    expect(partnerReturnPath("/admin")).toBe("/partner/dashboard");
    expect(partnerReturnPath("/partner/leads/new?admin=true")).toBe("/partner/dashboard");
    expect(partnerReturnPath("//example.com/partner/leads")).toBe("/partner/dashboard");
  });
});

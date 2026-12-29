import { describe, expect, it } from "vitest";
import { emptyPricing, pricingPreview, toMinor, type PricingPanel } from "./school-pricing";
import { accessRevision } from "../workspace/access-revision";

const panel: PricingPanel = {
  current: null,
  canNegotiate: true,
  demo: false,
  offers: [
    {
      id: "offer",
      name: "School",
      currency: "INR",
      model: "FIXED",
      cycles: [{ key: "MONTHLY", minor: "100000" }],
      trialDays: 14,
      features: ["library"],
      customRoleLimit: null,
    },
  ],
};
const draft = { ...emptyPricing(), offerId: "offer", cycle: "MONTHLY" };
describe("School pricing", () => {
  it("converts major amounts exactly using currency precision", () => {
    expect(toMinor("3250.5", "INR")).toBe("325050");
    expect(toMinor("90071992547409.93", "INR")).toBe("9007199254740993");
    expect(toMinor("25.1", "JPY")).toBeNull();
    expect(toMinor("1.234", "KWD")).toBe("1234");
    for (const value of ["-2", "0", "1e3", "0.001", "92233720368547758.08"])
      expect(toMinor(value, "INR")).toBeNull();
  });
  it("keeps the quoted price separate from a custom agreement", () => {
    expect(pricingPreview(panel, emptyPricing()).request).toBeUndefined();
    expect(pricingPreview(panel, draft).minor).toBe("100000");
    expect(
      pricingPreview(panel, { ...draft, price: "800.05", trial: true, days: "14" }).request,
    ).toMatchObject({ kind: "start", priceMinor: "80005", expectedMinor: "100000", trialDays: 14 });
  });
  it("blocks invalid cycles, amounts and trials", () => {
    for (const changes of [
      { cycle: "INVALID" },
      { price: "0" },
      { trial: true, days: "366" },
      { trial: true, days: "0" },
    ]) {
      const result = pricingPreview(panel, { ...draft, ...changes });
      expect(result.issue).toBeTruthy();
      expect(result.request).toBeUndefined();
    }
  });
  it("refreshes on entitlement, plan or membership changes, ignoring list order", () => {
    const summary = {
      roleIds: ["b", "a"],
      enabledFeatures: ["library"],
      planVersion: 1,
      policyVersion: 1,
    };
    const current = accessRevision("m", summary);
    expect(accessRevision("m", { ...summary, roleIds: ["a", "b"] })).toBe(current);
    expect(accessRevision("other", summary)).not.toBe(current);
    expect(accessRevision("m", { ...summary, enabledFeatures: [] })).not.toBe(current);
    expect(accessRevision("m", { ...summary, planVersion: 2 })).not.toBe(current);
  });
});

import { describe, expect, it } from "vitest";
import { getBillingPeriod } from "./billing-periods";
import { formatMinorUnits, parseMajorAmountToMinorUnits } from "./money";
import {
  calculateAddOnSubtotal,
  calculatePlanPrice,
  calculateRecurringSubtotal,
  type BillableStudentUsage,
} from "./pricing";
import { assertSubscriptionTransition, canTransitionSubscription } from "./subscription-policy";

describe("billing money and pricing", () => {
  it("parses and formats minor units without floating-point arithmetic", () => {
    expect(parseMajorAmountToMinorUnits("499.00")).toBe(49900n);
    expect(parseMajorAmountToMinorUnits("295.991", 3)).toBe(295991n);
    expect(formatMinorUnits(99900n)).toBe("999.00");
    expect(() => parseMajorAmountToMinorUnits("1.001")).toThrow(RangeError);
    expect(() => parseMajorAmountToMinorUnits("-1.00")).toThrow(TypeError);
  });

  it("calculates fixed, per-student and hybrid recurring prices from measured usage", () => {
    const usage: BillableStudentUsage = {
      activeStudentCount: 125,
      measuredAt: new Date("2026-12-01T00:00:00.000Z"),
    };

    expect(calculatePlanPrice({
      model: "FIXED",
      currency: "INR",
      pricePerCycleMinor: 99900n,
    }, "MONTHLY")).toEqual({ currency: "INR", amountMinor: 99900n });
    expect(calculatePlanPrice({
      model: "PER_STUDENT",
      currency: "INR",
      pricePerStudentPerMonthMinor: 1000n,
      minimumBillableStudents: 150,
    }, "QUARTERLY", usage)).toEqual({ currency: "INR", amountMinor: 450000n });
    expect(calculatePlanPrice({
      model: "HYBRID",
      currency: "INR",
      basePricePerCycleMinor: 50000n,
      includedStudents: 100,
      additionalStudentPerMonthMinor: 250n,
    }, "QUARTERLY", usage)).toEqual({ currency: "INR", amountMinor: 68750n });
  });

  it("requires explicit student usage and preserves add-on quantities", () => {
    expect(() => calculatePlanPrice({
      model: "PER_STUDENT",
      currency: "INR",
      pricePerStudentPerMonthMinor: 100n,
    }, "MONTHLY")).toThrow("measured");
    expect(calculateAddOnSubtotal("INR", [
      { currency: "INR", unitPricePerCycleMinor: 5000n, quantity: 2 },
    ])).toEqual({ currency: "INR", amountMinor: 10000n });
    expect(calculateRecurringSubtotal(
      { currency: "INR", amountMinor: 49900n },
      [{ currency: "INR", unitPricePerCycleMinor: 5000n, quantity: 2 }],
    )).toEqual({ currency: "INR", amountMinor: 59900n });
    expect(() => calculateRecurringSubtotal({ currency: "INR", amountMinor: -1n })).toThrow(RangeError);
    expect(() => calculateRecurringSubtotal(
      { currency: "INR", amountMinor: 100n },
      [{ currency: "USD", unitPricePerCycleMinor: 10n, quantity: 1 }],
    )).toThrow("currencies must match");
  });
});

describe("billing periods and subscription policy", () => {
  it("anchors month-end billing periods and clamps leap-year dates", () => {
    const anchor = new Date("2024-01-31T12:00:00.000Z");
    const first = getBillingPeriod(anchor, "MONTHLY");
    const second = getBillingPeriod(anchor, "MONTHLY", 1);
    const quarterly = getBillingPeriod(anchor, "QUARTERLY");
    const halfYearly = getBillingPeriod(anchor, "HALF_YEARLY");
    const annualAnchor = new Date("2024-02-29T08:30:00.000Z");
    const annual = getBillingPeriod(annualAnchor, "YEARLY");
    expect(first.endExclusive.toISOString()).toBe("2024-02-29T12:00:00.000Z");
    expect(second.start.toISOString()).toBe("2024-02-29T12:00:00.000Z");
    expect(second.endExclusive.toISOString()).toBe("2024-03-31T12:00:00.000Z");
    expect(quarterly.endExclusive.toISOString()).toBe("2024-04-30T12:00:00.000Z");
    expect(halfYearly.endExclusive.toISOString()).toBe("2024-07-31T12:00:00.000Z");
    expect(annual.endExclusive.toISOString()).toBe("2025-02-28T08:30:00.000Z");
    expect(() => getBillingPeriod(anchor, "MONTHLY", -1)).toThrow(RangeError);
  });

  it("enforces explicit subscription transitions", () => {
    expect(canTransitionSubscription("TRIALING", "ACTIVE")).toBe(true);
    expect(canTransitionSubscription("CANCELLED", "ACTIVE")).toBe(false);
    expect(() => assertSubscriptionTransition("EXPIRED", "ACTIVE")).toThrow("not allowed");
  });
});

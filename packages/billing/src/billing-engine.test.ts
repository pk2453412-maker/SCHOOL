import { describe, expect, it } from "vitest";
import { calculateDiscount } from "./discounts";
import { calculateInvoiceDraftTotals } from "./invoice-calculation";
import { calculateProration } from "./proration";
import { calculateCollectedCommission, calculateRefundCommissionAdjustment } from "./commission-foundation";
import { getRefundableBalance, validateRefundAmount } from "./refunds";
import {
  calculateArrByCurrency,
  calculateMrrByCurrency,
} from "./revenue-analytics";
import { calculateTax } from "./taxes";
import { calculateTrialPeriod } from "./trial-periods";
import { checkUsageCapacity } from "./usage-capacity";
import {
  createPlanInputSchema,
  planVersionConfigurationSchema,
} from "./validations/catalog";
import {
  billingProfileInputSchema,
  createSubscriptionInputSchema,
  manualPaymentInputSchema,
} from "./validations/billing-lifecycle";

describe("billing adjustments and taxes", () => {
  it("rounds discounts half-up and caps them at the eligible subtotal", () => {
    expect(calculateDiscount({ currency: "INR", amountMinor: 1500n }, {
      currency: "INR",
      kind: "PERCENTAGE",
      basisPoints: 3333,
    })).toEqual({ currency: "INR", amountMinor: 500n });
    expect(calculateDiscount({ currency: "INR", amountMinor: 1500n }, {
      currency: "INR",
      kind: "PERCENTAGE",
      basisPoints: 5000,
      maximumDiscountMinor: 400n,
    })).toEqual({ currency: "INR", amountMinor: 400n });
    expect(calculateDiscount(
      { currency: "INR", amountMinor: 100n },
      { currency: "INR", kind: "FIXED", amountMinor: 500n },
    )).toEqual({ currency: "INR", amountMinor: 100n });
    expect(() => calculateDiscount(
      { currency: "INR", amountMinor: 100n },
      { currency: "INR", kind: "PERCENTAGE", basisPoints: 10_001 },
    )).toThrow(RangeError);
    expect(() => calculateDiscount(
      { currency: "INR", amountMinor: 100n },
      { currency: "USD", kind: "FIXED", amountMinor: 50n },
    )).toThrow("currencies must match");
  });

  it("calculates inclusive and exclusive tax using explicit configured rates", () => {
    const rates = [
      { key: "cgst", basisPoints: 900 },
      { key: "sgst", basisPoints: 900 },
    ];
    expect(calculateTax({
      currency: "INR",
      subtotalMinor: 10_000n,
      mode: "EXCLUSIVE",
      rates,
    })).toMatchObject({
      taxableMinor: 10_000n,
      taxMinor: 1_800n,
      totalMinor: 11_800n,
    });
    expect(calculateTax({
      currency: "INR",
      subtotalMinor: 11_800n,
      mode: "INCLUSIVE",
      rates,
    })).toMatchObject({
      taxableMinor: 10_000n,
      taxMinor: 1_800n,
      totalMinor: 11_800n,
      lines: [
        { key: "cgst", amountMinor: 900n },
        { key: "sgst", amountMinor: 900n },
      ],
    });
    expect(() => calculateTax({
      currency: "INR",
      subtotalMinor: 100n,
      discountMinor: 101n,
      mode: "EXCLUSIVE",
      rates: [],
    })).toThrow("cannot exceed");
  });
});

describe("billing usage and analytics", () => {
  it("fails closed for unknown limited usage and accounts for reservations", () => {
    expect(checkUsageCapacity({
      observation: { status: "UNKNOWN" },
      limit: { kind: "LIMITED", value: 10n },
      requested: 1n,
    })).toEqual({ allowed: false, available: null, reason: "USAGE_UNKNOWN" });
    expect(checkUsageCapacity({
      observation: { status: "KNOWN", used: 7n, reserved: 2n },
      limit: { kind: "LIMITED", value: 10n },
      requested: 1n,
    })).toEqual({ allowed: true, remainingAfterRequest: 0n, reason: "WITHIN_LIMIT" });
    expect(checkUsageCapacity({
      observation: { status: "KNOWN", used: 7n, reserved: 2n },
      limit: { kind: "LIMITED", value: 10n },
      requested: 2n,
    })).toEqual({ allowed: false, available: 1n, reason: "LIMIT_REACHED" });
  });

  it("normalizes immutable recurring snapshots and excludes inactive or one-time revenue", () => {
    const snapshots = [
      { status: "ACTIVE" as const, recurring: true, currency: "INR", amountPerCycleMinor: 99900n, cycle: "MONTHLY" as const },
      { status: "ACTIVE" as const, recurring: true, currency: "INR", amountPerCycleMinor: 1_200_000n, cycle: "YEARLY" as const },
      { status: "TRIALING" as const, recurring: true, currency: "INR", amountPerCycleMinor: 50000n, cycle: "MONTHLY" as const },
      { status: "ACTIVE" as const, recurring: false, currency: "INR", amountPerCycleMinor: 25000n, cycle: "MONTHLY" as const },
      { status: "ACTIVE" as const, recurring: true, currency: "USD", amountPerCycleMinor: 1200n, cycle: "YEARLY" as const },
    ];
    expect(calculateMrrByCurrency(snapshots)).toEqual(new Map([
      ["INR", 199900n],
      ["USD", 100n],
    ]));
    expect(calculateArrByCurrency(snapshots)).toEqual(new Map([
      ["INR", 2_398_800n],
      ["USD", 1_200n],
    ]));
  });
});

describe("subscription proration", () => {
  it("creates a rounded charge or credit from remaining period time", () => {
    const periodStart = new Date("2026-01-01T00:00:00.000Z");
    const periodEndExclusive = new Date("2026-01-31T00:00:00.000Z");
    const effectiveAt = new Date("2026-01-16T00:00:00.000Z");
    expect(calculateProration({
      currency: "INR",
      currentPriceMinor: 10_000n,
      replacementPriceMinor: 20_000n,
      periodStart,
      effectiveAt,
      periodEndExclusive,
    })).toMatchObject({ chargeMinor: 5_000n, creditMinor: 0n });
    expect(calculateProration({
      currency: "INR",
      currentPriceMinor: 20_000n,
      replacementPriceMinor: 10_000n,
      periodStart,
      effectiveAt,
      periodEndExclusive,
    })).toMatchObject({ chargeMinor: 0n, creditMinor: 5_000n });
  });
});

describe("sales partner commission foundation", () => {
  it("calculates first collection and renewal commission from actually collected eligible revenue", () => {
    expect(calculateCollectedCommission({
      eligibleInvoiceMinor: 3_000_000n,
      invoiceTotalMinor: 3_000_000n,
      collectedBeforeMinor: 0n,
      collectedNowMinor: 3_000_000n,
      eligiblePreviouslyRecordedMinor: 0n,
      rateBasisPoints: 2_000,
    })).toEqual({ eligibleBasisMinor: 3_000_000n, commissionMinor: 600_000n });
    expect(calculateCollectedCommission({
      eligibleInvoiceMinor: 3_000_000n,
      invoiceTotalMinor: 3_000_000n,
      collectedBeforeMinor: 0n,
      collectedNowMinor: 3_000_000n,
      eligiblePreviouslyRecordedMinor: 0n,
      rateBasisPoints: 1_000,
    })).toEqual({ eligibleBasisMinor: 3_000_000n, commissionMinor: 300_000n });
  });

  it("allocates installments without renewal reclassification and records refundable commission adjustments", () => {
    const first = calculateCollectedCommission({
      eligibleInvoiceMinor: 3_000_000n, invoiceTotalMinor: 3_000_000n,
      collectedBeforeMinor: 0n, collectedNowMinor: 1_000_000n,
      eligiblePreviouslyRecordedMinor: 0n, rateBasisPoints: 2_000,
    });
    const second = calculateCollectedCommission({
      eligibleInvoiceMinor: 3_000_000n, invoiceTotalMinor: 3_000_000n,
      collectedBeforeMinor: 1_000_000n, collectedNowMinor: 1_500_000n,
      eligiblePreviouslyRecordedMinor: first.eligibleBasisMinor, rateBasisPoints: 2_000,
    });
    expect(first.commissionMinor + second.commissionMinor).toBe(500_000n);
    expect(calculateCollectedCommission({
      eligibleInvoiceMinor: 3_000_000n, invoiceTotalMinor: 3_000_000n,
      collectedBeforeMinor: 2_500_000n, collectedNowMinor: 500_000n,
      eligiblePreviouslyRecordedMinor: first.eligibleBasisMinor + second.eligibleBasisMinor,
      rateBasisPoints: 2_000,
    }).eligibleBasisMinor).toBe(500_000n);
    expect(calculateRefundCommissionAdjustment({
      eligibleInvoiceMinor: 3_000_000n, invoiceTotalMinor: 3_000_000n,
      refundedBeforeMinor: 0n, refundNowMinor: 500_000n, rateBasisPoints: 2_000,
    })).toEqual({ eligibleBasisMinor: 500_000n, commissionAdjustmentMinor: 100_000n });
  });
});

describe("invoice drafts and refunds", () => {
  it("calculates exact invoice draft totals and rejects mixed-currency lines", () => {
    expect(calculateInvoiceDraftTotals({
      currency: "INR",
      lines: [
        { description: "Annual plan", quantity: 1, unitPrice: { currency: "INR", amountMinor: 10_000n } },
        { description: "Additional branch", quantity: 2, unitPrice: { currency: "INR", amountMinor: 1_000n } },
      ],
      discount: { currency: "INR", kind: "FIXED", amountMinor: 1_000n },
      taxMode: "EXCLUSIVE",
      taxRates: [{ key: "igst", basisPoints: 1_800 }],
    })).toMatchObject({
      currency: "INR",
      subtotalMinor: 12_000n,
      discountMinor: 1_000n,
      taxableMinor: 11_000n,
      taxMinor: 1_980n,
      totalMinor: 12_980n,
    });
    expect(() => calculateInvoiceDraftTotals({
      currency: "INR",
      lines: [{ description: "Plan", quantity: 1, unitPrice: { currency: "USD", amountMinor: 100n } }],
      taxMode: "EXCLUSIVE",
      taxRates: [],
    })).toThrow("currencies must match");
    expect(() => calculateInvoiceDraftTotals({
      currency: "INR",
      lines: [{ description: "Overflow", quantity: 2, unitPrice: { currency: "INR", amountMinor: 9_223_372_036_854_775_807n } }],
      taxMode: "EXCLUSIVE",
      taxRates: [],
    })).toThrow(RangeError);
  });

  it("reserves pending refunds against the captured balance", () => {
    const refundable = getRefundableBalance({
      captured: { currency: "INR", amountMinor: 10_000n },
      completedRefunds: { currency: "INR", amountMinor: 2_000n },
      reservedRefunds: { currency: "INR", amountMinor: 3_000n },
    });
    expect(refundable).toEqual({ currency: "INR", amountMinor: 5_000n });
    expect(validateRefundAmount(
      { currency: "INR", amountMinor: 5_000n },
      refundable,
    )).toEqual({ currency: "INR", amountMinor: 5_000n });
    expect(() => validateRefundAmount(
      { currency: "INR", amountMinor: 5_001n },
      refundable,
    )).toThrow(RangeError);
    expect(() => getRefundableBalance({
      captured: { currency: "INR", amountMinor: 10_000n },
      completedRefunds: { currency: "INR", amountMinor: 5_000n },
      reservedRefunds: { currency: "INR", amountMinor: 5_001n },
    })).toThrow(RangeError);
  });
});

describe("trial period arithmetic", () => {
  it("uses a configurable UTC duration and an exclusive end", () => {
    const start = new Date("2026-03-01T10:30:00.000Z");
    expect(calculateTrialPeriod(start, 14)).toEqual({
      start,
      endExclusive: new Date("2026-03-15T10:30:00.000Z"),
    });
    expect(() => calculateTrialPeriod(start, 0)).toThrow(RangeError);
    expect(() => calculateTrialPeriod(new Date(8_640_000_000_000_000), 1)).toThrow(RangeError);
  });
});

describe("versioned plan catalog validation", () => {
  const configuration = {
    name: "Starter",
    description: "A test configuration, not a commercial offer.",
    pricing: {
      model: "FIXED",
      currency: "INR",
      prices: { MONTHLY: "49900" },
    },
    billingCycles: ["MONTHLY"],
    trialDays: 14,
    gracePeriodDays: 7,
    features: ["school-profile"],
    limits: { activeStudents: "100", storageBytes: null },
    supportLevel: "STANDARD",
  };

  it("accepts exact minor-unit strings and explicit unlimited limits", () => {
    expect(planVersionConfigurationSchema.parse(configuration).pricing).toEqual(configuration.pricing);
    expect(createPlanInputSchema.parse({
      code: "STARTER",
      configuration,
    })).toMatchObject({ code: "STARTER", publish: false });
  });

  describe("billing lifecycle validation", () => {
    it("validates billing profiles and authoritative subscription inputs", () => {
      expect(billingProfileInputSchema.parse({
        legalName: "Example School",
        addressLine1: "1 Main Road",
        city: "Test City",
        stateProvince: "State",
        countryCode: "IN",
        postalCode: "123456",
      }).legalName).toBe("Example School");
      expect(createSubscriptionInputSchema.parse({
        schoolId: "550e8400-e29b-41d4-a716-446655440000",
        planVersionId: "550e8400-e29b-41d4-a716-446655440001",
        billingCycle: "MONTHLY",
        reason: "Initial subscription",
      }).billingCycle).toBe("MONTHLY");
    });

    it("rejects invalid manual payment amounts and client-supplied methods", () => {
      expect(manualPaymentInputSchema.safeParse({
        schoolId: "550e8400-e29b-41d4-a716-446655440000",
        invoiceId: "550e8400-e29b-41d4-a716-446655440001",
        amountMinor: "-1",
        currency: "INR",
        paymentMethod: "UPI",
        paymentDate: "2026-12-09T10:00:00.000Z",
      }).success).toBe(false);
    });
  });

  it("rejects fractional, oversized, duplicate, or inconsistent plan values", () => {
    expect(planVersionConfigurationSchema.safeParse({
      ...configuration,
      pricing: { ...configuration.pricing, prices: { MONTHLY: "499.00" } },
    }).success).toBe(false);
    expect(planVersionConfigurationSchema.safeParse({
      ...configuration,
      pricing: { ...configuration.pricing, prices: { MONTHLY: "9223372036854775808" } },
    }).success).toBe(false);
    expect(planVersionConfigurationSchema.safeParse({
      ...configuration,
      billingCycles: ["MONTHLY", "MONTHLY"],
    }).success).toBe(false);
    expect(planVersionConfigurationSchema.safeParse({
      ...configuration,
      pricing: { ...configuration.pricing, prices: {} },
    }).success).toBe(false);
  });
});

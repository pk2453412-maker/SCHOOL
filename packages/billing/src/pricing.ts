import { getBillingCycleMonths, type BillingCycle } from "./billing-periods";
import { assertCurrencyCode, assertMinorUnits, type BillingAmount } from "./money";

export type PricingConfiguration =
  | { model: "FIXED"; currency: string; pricePerCycleMinor: bigint }
  | {
      model: "PER_STUDENT";
      currency: string;
      pricePerStudentPerMonthMinor: bigint;
      minimumBillableStudents?: number;
      minimumMonthlyChargeMinor?: bigint;
    }
  | {
      model: "HYBRID";
      currency: string;
      basePricePerCycleMinor: bigint;
      includedStudents: number;
      additionalStudentPerMonthMinor: bigint;
    }
  | { model: "TIERED"; currency: string; method: "VOLUME" | "GRADUATED" | "FIXED_RANGE";
      tiers: readonly { upTo: number | null; monthlyMinor: bigint }[] };

export interface BillableStudentUsage {
  activeStudentCount: number;
  measuredAt: Date;
}

export interface RecurringAddOn {
  currency: string;
  unitPricePerCycleMinor: bigint;
  quantity: number;
}

function assertStudentUsage(usage: BillableStudentUsage | undefined): BillableStudentUsage {
  if (
    !usage ||
    !Number.isSafeInteger(usage.activeStudentCount) ||
    usage.activeStudentCount < 0 ||
    !Number.isFinite(usage.measuredAt.getTime())
  ) {
    throw new TypeError("A measured, non-negative billable student count is required");
  }
  return usage;
}

function assertQuantity(quantity: number): number {
  if (!Number.isSafeInteger(quantity) || quantity < 0) {
    throw new TypeError("Add-on quantity must be a non-negative safe integer");
  }
  return quantity;
}

export function calculatePlanPrice(
  pricing: PricingConfiguration,
  cycle: BillingCycle,
  usage?: BillableStudentUsage,
): BillingAmount {
  const currency = assertCurrencyCode(pricing.currency);
  const cycleMonths = getBillingCycleMonths(cycle);

  if (pricing.model === "FIXED") {
    return { currency, amountMinor: assertMinorUnits(pricing.pricePerCycleMinor) };
  }

  const measuredUsage = assertStudentUsage(usage);
  if (pricing.model === "PER_STUDENT") {
    const minimumStudents = pricing.minimumBillableStudents ?? 0;
    if (!Number.isSafeInteger(minimumStudents) || minimumStudents < 0) {
      throw new TypeError("Minimum billable student count must be a non-negative safe integer");
    }
    const minimumMonthlyCharge = assertMinorUnits(pricing.minimumMonthlyChargeMinor ?? 0n);
    const billableStudents = Math.max(measuredUsage.activeStudentCount, minimumStudents);
    const variableMonthlyCharge =
      assertMinorUnits(pricing.pricePerStudentPerMonthMinor) * BigInt(billableStudents);
    const monthlyCharge = variableMonthlyCharge > minimumMonthlyCharge
      ? variableMonthlyCharge
      : minimumMonthlyCharge;
    return { currency, amountMinor: assertMinorUnits(monthlyCharge * BigInt(cycleMonths)) };
  }

  if (pricing.model === "TIERED") {
    const count = measuredUsage.activeStudentCount;
    let previous = 0;
    let monthly = 0n;
    let selected = false;
    if (!pricing.tiers.length || pricing.tiers.length > 30 || pricing.tiers.at(-1)?.upTo !== null) {
      throw new RangeError("Pricing tiers must end with an unlimited range");
    }
    pricing.tiers.forEach((tier, index) => {
      const limit = tier.upTo;
      if (limit === null ? index !== pricing.tiers.length - 1 : !Number.isSafeInteger(limit) || limit <= previous) {
        throw new RangeError("Tier limits must increase");
      }
      const price = assertMinorUnits(tier.monthlyMinor);
      if (pricing.method === "GRADUATED") monthly += price * BigInt(Math.max(0, Math.min(count, limit ?? count) - previous));
      else if (!selected && count > 0 && (limit === null || count <= limit)) {
        monthly = pricing.method === "VOLUME" ? price * BigInt(count) : price;
        selected = true;
      }
      if (limit !== null) previous = limit;
    });
    return { currency, amountMinor: assertMinorUnits(monthly * BigInt(cycleMonths)) };
  }

  if (!Number.isSafeInteger(pricing.includedStudents) || pricing.includedStudents < 0) {
    throw new TypeError("Included student allowance must be a non-negative safe integer");
  }
  const basePrice = assertMinorUnits(pricing.basePricePerCycleMinor);
  const additionalStudents = Math.max(0, measuredUsage.activeStudentCount - pricing.includedStudents);
  const additionalPrice = assertMinorUnits(pricing.additionalStudentPerMonthMinor) *
    BigInt(additionalStudents) * BigInt(cycleMonths);
  return { currency, amountMinor: assertMinorUnits(basePrice + additionalPrice) };
}

export function calculateAddOnSubtotal(
  currencyInput: string,
  addOns: readonly RecurringAddOn[],
): BillingAmount {
  const currency = assertCurrencyCode(currencyInput);
  const amountMinor = addOns.reduce((total, addOn) => {
    if (assertCurrencyCode(addOn.currency) !== currency) {
      throw new TypeError("Plan and add-on currencies must match");
    }
    const quantity = assertQuantity(addOn.quantity);
    const unitPrice = assertMinorUnits(addOn.unitPricePerCycleMinor);
    return assertMinorUnits(total + unitPrice * BigInt(quantity));
  }, 0n);
  return { currency, amountMinor };
}

export function calculateRecurringSubtotal(
  planPrice: BillingAmount,
  addOns: readonly RecurringAddOn[] = [],
): BillingAmount {
  const currency = assertCurrencyCode(planPrice.currency);
  const amountMinor = assertMinorUnits(planPrice.amountMinor);
  const addOnSubtotal = calculateAddOnSubtotal(currency, addOns);
  return { currency, amountMinor: assertMinorUnits(amountMinor + addOnSubtotal.amountMinor) };
}

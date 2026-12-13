import {
  assertCurrencyCode,
  assertMinorUnits,
  roundRatioHalfUp,
} from "./money";

export interface TaxRate {
  key: string;
  basisPoints: number;
}

export interface TaxCalculation {
  currency: string;
  subtotalMinor: bigint;
  discountMinor: bigint;
  taxableMinor: bigint;
  taxMinor: bigint;
  totalMinor: bigint;
  lines: Array<{ key: string; basisPoints: number; amountMinor: bigint }>;
}

function validateRates(rates: readonly TaxRate[]): bigint {
  const seenKeys = new Set<string>();
  return rates.reduce((total, rate) => {
    if (
      !/^[A-Za-z0-9._-]{1,64}$/.test(rate.key) ||
      rate.key !== rate.key.trim() ||
      seenKeys.has(rate.key)
    ) {
      throw new TypeError("Tax component keys must be non-empty and unique");
    }
    if (!Number.isSafeInteger(rate.basisPoints) || rate.basisPoints < 0) {
      throw new RangeError("Tax basis points must be a non-negative safe integer");
    }
    seenKeys.add(rate.key);
    return total + BigInt(rate.basisPoints);
  }, 0n);
}

function allocateInclusiveTax(totalTaxMinor: bigint, rates: readonly TaxRate[], totalRate: bigint) {
  if (totalRate === 0n) {
    return rates.map((rate) => ({ ...rate, amountMinor: 0n }));
  }

  const allocated = rates.map((rate) => {
    const numerator = totalTaxMinor * BigInt(rate.basisPoints);
    return {
      ...rate,
      amountMinor: numerator / totalRate,
      remainder: numerator % totalRate,
    };
  });
  let remaining = totalTaxMinor - allocated.reduce((sum, line) => sum + line.amountMinor, 0n);
  const remainderOrder = [...allocated].sort((left, right) => {
    if (left.remainder > right.remainder) return -1;
    if (left.remainder < right.remainder) return 1;
    return left.key < right.key ? -1 : left.key > right.key ? 1 : 0;
  });
  for (const line of remainderOrder) {
    if (remaining === 0n) break;
    line.amountMinor += 1n;
    remaining -= 1n;
  }

  return allocated.map(({ key, basisPoints, amountMinor }) => ({ key, basisPoints, amountMinor }));
}

export function calculateTax(input: {
  currency: string;
  subtotalMinor: bigint;
  discountMinor?: bigint;
  mode: "EXCLUSIVE" | "INCLUSIVE";
  rates: readonly TaxRate[];
}): TaxCalculation {
  if (input.rates.length > 20) throw new RangeError("At most twenty tax components are supported");
  const currency = assertCurrencyCode(input.currency);
  const subtotal = assertMinorUnits(input.subtotalMinor);
  const discount = assertMinorUnits(input.discountMinor ?? 0n);
  if (discount > subtotal) throw new RangeError("Discount cannot exceed the subtotal");
  const gross = subtotal - discount;
  const totalRate = validateRates(input.rates);

  if (input.mode === "EXCLUSIVE") {
    const lines = input.rates.map((rate) => ({
      ...rate,
      amountMinor: roundRatioHalfUp(
        gross * BigInt(rate.basisPoints),
        10_000n,
      ),
    }));
    const taxMinor = lines.reduce((sum, line) => sum + line.amountMinor, 0n);
    return {
      currency,
      subtotalMinor: subtotal,
      discountMinor: discount,
      taxableMinor: gross,
      taxMinor: assertMinorUnits(taxMinor),
      totalMinor: assertMinorUnits(gross + taxMinor),
      lines,
    };
  }

  const taxableMinor = totalRate === 0n
    ? gross
    : roundRatioHalfUp(gross * 10_000n, 10_000n + totalRate);
  const taxMinor = gross - taxableMinor;
  const lines = allocateInclusiveTax(taxMinor, input.rates, totalRate);
  return {
    currency,
    subtotalMinor: subtotal,
    discountMinor: discount,
    taxableMinor: assertMinorUnits(taxableMinor),
    taxMinor: assertMinorUnits(taxMinor),
    totalMinor: gross,
    lines,
  };
}

import {
  assertCurrencyCode,
  assertMinorUnits,
  roundRatioHalfUp,
  type BillingAmount,
} from "./money";

export type DiscountConfiguration =
  | { currency: string; kind: "FIXED"; amountMinor: bigint }
  | {
      currency: string;
      kind: "PERCENTAGE";
      basisPoints: number;
      maximumDiscountMinor?: bigint;
    };

export function calculateDiscount(
  subtotalInput: BillingAmount,
  discount: DiscountConfiguration,
): BillingAmount {
  const currency = assertCurrencyCode(subtotalInput.currency);
  if (assertCurrencyCode(discount.currency) !== currency) {
    throw new TypeError("Subtotal and discount currencies must match");
  }
  const subtotal = assertMinorUnits(subtotalInput.amountMinor);
  if (discount.kind === "FIXED") {
    const fixedAmount = assertMinorUnits(discount.amountMinor);
    return { currency, amountMinor: fixedAmount > subtotal ? subtotal : fixedAmount };
  }
  if (!Number.isSafeInteger(discount.basisPoints) || discount.basisPoints < 0 || discount.basisPoints > 10_000) {
    throw new RangeError("Percentage discounts must be from zero to 10000 basis points");
  }

  const calculated = roundRatioHalfUp(subtotal * BigInt(discount.basisPoints), 10_000n);
  const maximum = discount.maximumDiscountMinor === undefined
    ? subtotal
    : assertMinorUnits(discount.maximumDiscountMinor);
  return {
    currency,
    amountMinor: [calculated, maximum, subtotal].reduce((minimum, amount) =>
      amount < minimum ? amount : minimum),
  };
}

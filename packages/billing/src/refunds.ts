import {
  assertCurrencyCode,
  assertMinorUnits,
  type BillingAmount,
} from "./money";

export function getRefundableBalance(input: {
  captured: BillingAmount;
  completedRefunds: BillingAmount;
  reservedRefunds: BillingAmount;
}): BillingAmount {
  const currency = assertCurrencyCode(input.captured.currency);
  if (
    assertCurrencyCode(input.completedRefunds.currency) !== currency ||
    assertCurrencyCode(input.reservedRefunds.currency) !== currency
  ) {
    throw new TypeError("Captured payment and refund currencies must match");
  }

  const captured = assertMinorUnits(input.captured.amountMinor);
  const completed = assertMinorUnits(input.completedRefunds.amountMinor);
  const reserved = assertMinorUnits(input.reservedRefunds.amountMinor);
  if (completed + reserved > captured) {
    throw new RangeError("Refunded and reserved amounts cannot exceed captured funds");
  }
  return { currency, amountMinor: captured - completed - reserved };
}

export function validateRefundAmount(
  requested: BillingAmount,
  refundable: BillingAmount,
): BillingAmount {
  const currency = assertCurrencyCode(refundable.currency);
  if (assertCurrencyCode(requested.currency) !== currency) {
    throw new TypeError("Refund and refundable balance currencies must match");
  }
  const requestedMinor = assertMinorUnits(requested.amountMinor);
  if (requestedMinor === 0n || requestedMinor > assertMinorUnits(refundable.amountMinor)) {
    throw new RangeError("Refund amount must be positive and no greater than the refundable balance");
  }
  return { currency, amountMinor: requestedMinor };
}

import {
  assertCurrencyCode,
  assertMinorUnits,
  roundRatioHalfUp,
} from "./money";

export interface ProrationAdjustment {
  currency: string;
  chargeMinor: bigint;
  creditMinor: bigint;
  remainingMilliseconds: bigint;
  periodMilliseconds: bigint;
}

export function calculateProration(input: {
  currency: string;
  currentPriceMinor: bigint;
  replacementPriceMinor: bigint;
  periodStart: Date;
  effectiveAt: Date;
  periodEndExclusive: Date;
}): ProrationAdjustment {
  const currency = assertCurrencyCode(input.currency);
  const currentPrice = assertMinorUnits(input.currentPriceMinor);
  const replacementPrice = assertMinorUnits(input.replacementPriceMinor);
  const start = input.periodStart.getTime();
  const effective = input.effectiveAt.getTime();
  const end = input.periodEndExclusive.getTime();
  if (
    ![start, effective, end].every(Number.isSafeInteger) ||
    end <= start ||
    effective < start ||
    effective > end ||
    !Number.isSafeInteger(end - start)
  ) {
    throw new RangeError("Proration dates must satisfy periodStart <= effectiveAt <= periodEndExclusive");
  }

  const periodMilliseconds = BigInt(end - start);
  const remainingMilliseconds = BigInt(end - effective);
  const priceDifference = replacementPrice - currentPrice;
  const roundedDifference = priceDifference < 0n
    ? -roundRatioHalfUp((-priceDifference) * remainingMilliseconds, periodMilliseconds)
    : roundRatioHalfUp(priceDifference * remainingMilliseconds, periodMilliseconds);

  return {
    currency,
    chargeMinor: assertMinorUnits(roundedDifference > 0n ? roundedDifference : 0n),
    creditMinor: assertMinorUnits(roundedDifference < 0n ? -roundedDifference : 0n),
    remainingMilliseconds,
    periodMilliseconds,
  };
}

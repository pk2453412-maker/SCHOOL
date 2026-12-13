import { maxBigInt, minBigInt, multiplyRatioRoundHalfUp } from "../money";

export interface DiscountRuleInput {
  mode: "FIXED" | "PERCENTAGE";
  fixedAmountMinor: bigint;
  percentageBps: number;
  maxDiscountMinor: bigint | null;
  validFrom?: Date | null;
  validTo?: Date | null;
  applicableFeeCategoryIds?: readonly string[] | null;
}

export function assertDiscountRuleWithinValidity(
  rule: DiscountRuleInput,
  asOfDate: Date,
): void {
  if (rule.validFrom && asOfDate.getTime() < rule.validFrom.getTime()) {
    throw new Error("Discount rule is not yet active on the evaluation date");
  }
  if (rule.validTo && asOfDate.getTime() > rule.validTo.getTime()) {
    throw new Error("Discount rule validity period has expired");
  }
}

export function calculateDiscount(input: {
  rule: DiscountRuleInput;
  eligibleAmountMinor: bigint;
  feeCategoryId?: string | null;
  asOfDate?: Date;
}): bigint {
  if (input.eligibleAmountMinor <= 0n) return 0n;
  if (input.asOfDate) {
    assertDiscountRuleWithinValidity(input.rule, input.asOfDate);
  }
  if (
    input.feeCategoryId &&
    input.rule.applicableFeeCategoryIds &&
    input.rule.applicableFeeCategoryIds.length > 0 &&
    !input.rule.applicableFeeCategoryIds.includes(input.feeCategoryId)
  ) {
    return 0n;
  }

  let discount =
    input.rule.mode === "FIXED"
      ? input.rule.fixedAmountMinor
      : multiplyRatioRoundHalfUp(
          input.eligibleAmountMinor,
          BigInt(input.rule.percentageBps),
          10_000n,
        );
  if (input.rule.maxDiscountMinor !== null) {
    discount = minBigInt(discount, input.rule.maxDiscountMinor);
  }
  return maxBigInt(0n, minBigInt(discount, input.eligibleAmountMinor));
}

export function applyMultipleDiscountsSafely(input: {
  eligibleAmountMinor: bigint;
  discounts: readonly DiscountRuleInput[];
  feeCategoryId?: string | null;
  asOfDate?: Date;
}): { totalDiscountMinor: bigint; netAmountMinor: bigint; breakdownMinor: bigint[] } {
  let remaining = input.eligibleAmountMinor;
  const breakdownMinor: bigint[] = [];
  for (const rule of input.discounts) {
    const applied = calculateDiscount({
      rule,
      eligibleAmountMinor: remaining,
      feeCategoryId: input.feeCategoryId,
      asOfDate: input.asOfDate,
    });
    breakdownMinor.push(applied);
    remaining = maxBigInt(0n, remaining - applied);
  }
  return {
    totalDiscountMinor: input.eligibleAmountMinor - remaining,
    netAmountMinor: remaining,
    breakdownMinor,
  };
}

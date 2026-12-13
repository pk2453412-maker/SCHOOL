import { getBillingCycleMonths, type BillingCycle } from "./billing-periods";
import { assertCurrencyCode, assertMinorUnits, roundRatioHalfUp } from "./money";
import type { SubscriptionStatus } from "./subscription-policy";

export interface RecurringSubscriptionSnapshot {
  status: SubscriptionStatus;
  recurring: boolean;
  currency: string;
  amountPerCycleMinor: bigint;
  cycle: BillingCycle;
}

export function calculateMrrByCurrency(
  snapshots: readonly RecurringSubscriptionSnapshot[],
): Map<string, bigint> {
  const mrr = new Map<string, bigint>();
  for (const snapshot of snapshots) {
    if (snapshot.status !== "ACTIVE" || !snapshot.recurring) continue;
    const currency = assertCurrencyCode(snapshot.currency);
    const amount = assertMinorUnits(snapshot.amountPerCycleMinor);
    const monthlyAmount = roundRatioHalfUp(amount, BigInt(getBillingCycleMonths(snapshot.cycle)));
    mrr.set(currency, (mrr.get(currency) ?? 0n) + monthlyAmount);
  }
  return mrr;
}

export function calculateArrByCurrency(
  snapshots: readonly RecurringSubscriptionSnapshot[],
): Map<string, bigint> {
  return new Map(
    [...calculateMrrByCurrency(snapshots)].map(([currency, mrrMinor]) => [currency, mrrMinor * 12n]),
  );
}

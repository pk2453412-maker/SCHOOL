export interface CashSessionSummary {
  openingBalanceMinor: bigint;
  inflowsMinor: bigint;
  outflowsMinor: bigint;
  expectedClosingMinor: bigint;
  countedClosingMinor: bigint | null;
  varianceMinor: bigint | null;
  requiresVarianceReview: boolean;
}

export function calculateCashRegisterSession(input: {
  openingBalanceMinor: bigint;
  transactions: readonly { direction: "IN" | "OUT"; amountMinor: bigint }[];
  countedClosingMinor?: bigint | null;
}): CashSessionSummary {
  let inflowsMinor = 0n;
  let outflowsMinor = 0n;
  for (const tx of input.transactions) {
    if (tx.amountMinor < 0n) throw new RangeError("Cash register transaction amount cannot be negative");
    if (tx.direction === "IN") inflowsMinor += tx.amountMinor;
    else outflowsMinor += tx.amountMinor;
  }
  const expectedClosingMinor = input.openingBalanceMinor + inflowsMinor - outflowsMinor;
  const counted = input.countedClosingMinor ?? null;
  const varianceMinor = counted !== null ? counted - expectedClosingMinor : null;
  return {
    openingBalanceMinor: input.openingBalanceMinor,
    inflowsMinor,
    outflowsMinor,
    expectedClosingMinor,
    countedClosingMinor: counted,
    varianceMinor,
    requiresVarianceReview: varianceMinor !== null && varianceMinor !== 0n,
  };
}

export interface MetricReconciliationReport {
  domain: "STUDENTS" | "ATTENDANCE" | "FINANCE_FEES" | "GENERAL_LEDGER" | "INVENTORY";
  sourceLabel: string;
  targetLabel: string;
  sourceTotal: string;
  targetTotal: string;
  variance: string;
  reconciles: boolean;
  checkedAtIso: string;
}

export function reconcileExactTotals(input: {
  domain: MetricReconciliationReport["domain"];
  sourceLabel: string;
  targetLabel: string;
  sourceValue: bigint | number;
  targetValue: bigint | number;
}): MetricReconciliationReport {
  const s = typeof input.sourceValue === "bigint" ? input.sourceValue : BigInt(Math.trunc(input.sourceValue));
  const t = typeof input.targetValue === "bigint" ? input.targetValue : BigInt(Math.trunc(input.targetValue));
  const variance = s - t;
  return {
    domain: input.domain,
    sourceLabel: input.sourceLabel,
    targetLabel: input.targetLabel,
    sourceTotal: s.toString(),
    targetTotal: t.toString(),
    variance: variance.toString(),
    reconciles: variance === 0n,
    checkedAtIso: new Date().toISOString(),
  };
}

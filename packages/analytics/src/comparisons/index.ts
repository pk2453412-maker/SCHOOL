export interface PeriodComparisonResult {
  currentValue: number;
  previousValue: number;
  absoluteDelta: number;
  percentChange: number | null;
  percentagePointDelta: number | null;
  direction: "UP" | "DOWN" | "FLAT";
  baselineStatus: "VALID" | "ZERO_BASELINE";
}

export function comparePeriodMetrics(input: {
  currentValue: number;
  previousValue: number;
  isPercentageMetric?: boolean;
}): PeriodComparisonResult {
  const delta = Math.round((input.currentValue - input.previousValue) * 10000) / 10000;
  const direction = delta > 0 ? "UP" : delta < 0 ? "DOWN" : "FLAT";

  if (input.previousValue === 0) {
    return {
      currentValue: input.currentValue,
      previousValue: 0,
      absoluteDelta: delta,
      percentChange: null, // Never divide by zero baseline
      percentagePointDelta: input.isPercentageMetric ? delta : null,
      direction,
      baselineStatus: "ZERO_BASELINE",
    };
  }

  const pct = Math.round(((delta / Math.abs(input.previousValue)) * 100) * 100) / 100;
  return {
    currentValue: input.currentValue,
    previousValue: input.previousValue,
    absoluteDelta: delta,
    percentChange: pct,
    percentagePointDelta: input.isPercentageMetric ? delta : null,
    direction,
    baselineStatus: "VALID",
  };
}

export interface BranchNormalizedMetricRow {
  branchId: string;
  branchName: string;
  numerator: number;
  denominator: number;
  normalizedRatePercent: number | null;
}

export function rankNormalizedBranches(
  rows: ReadonlyArray<{ branchId: string; branchName: string; numerator: number; denominator: number }>,
): BranchNormalizedMetricRow[] {
  return rows
    .map((r) => ({
      branchId: r.branchId,
      branchName: r.branchName,
      numerator: r.numerator,
      denominator: r.denominator,
      normalizedRatePercent:
        r.denominator > 0 ? Math.round(((r.numerator / r.denominator) * 100) * 100) / 100 : null,
    }))
    .sort((a, b) => (b.normalizedRatePercent ?? -1) - (a.normalizedRatePercent ?? -1));
}

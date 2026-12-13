export interface SafeRateResult {
  percentage: number | null;
  ratio: number | null;
  status: "OK" | "ZERO_DENOMINATOR" | "MISSING_DATA";
}

export function sumExactBigInt(values: ReadonlyArray<bigint | number | string | null | undefined>): bigint {
  let total = 0n;
  for (const v of values) {
    if (v === null || v === undefined || v === "") continue;
    total += typeof v === "bigint" ? v : BigInt(Math.trunc(Number(v)));
  }
  return total;
}

export function computeSafePercentage(
  numerator: number | null | undefined,
  denominator: number | null | undefined,
  decimals = 2,
): SafeRateResult {
  if (numerator === null || numerator === undefined || denominator === null || denominator === undefined) {
    return { percentage: null, ratio: null, status: "MISSING_DATA" };
  }
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator <= 0) {
    return { percentage: null, ratio: null, status: "ZERO_DENOMINATOR" };
  }
  const factor = 10 ** decimals;
  const ratio = numerator / denominator;
  const percentage = Math.round(ratio * 100 * factor) / factor;
  return { percentage, ratio: Math.round(ratio * factor * 100) / (factor * 100), status: "OK" };
}

/**
 * Computes true denominator-weighted percentage across heterogeneous groups
 * instead of averaging unweighted percentages (which skews small sections/branches).
 */
export function computeWeightedPercentage(
  cohorts: ReadonlyArray<{ numerator: number | null | undefined; denominator: number | null | undefined }>,
  decimals = 2,
): SafeRateResult {
  let numSum = 0;
  let denSum = 0;
  let validCohorts = 0;

  for (const c of cohorts) {
    if (
      c.numerator !== null &&
      c.numerator !== undefined &&
      c.denominator !== null &&
      c.denominator !== undefined &&
      Number.isFinite(c.numerator) &&
      Number.isFinite(c.denominator) &&
      c.denominator > 0
    ) {
      numSum += c.numerator;
      denSum += c.denominator;
      validCohorts += 1;
    }
  }

  if (validCohorts === 0) {
    return { percentage: null, ratio: null, status: cohorts.length === 0 ? "MISSING_DATA" : "ZERO_DENOMINATOR" };
  }
  return computeSafePercentage(numSum, denSum, decimals);
}

export function computeRunningTotal(values: ReadonlyArray<number>): number[] {
  const out: number[] = [];
  let running = 0;
  for (const v of values) {
    running += Number.isFinite(v) ? v : 0;
    out.push(Math.round(running * 10000) / 10000);
  }
  return out;
}

export function aggregateNumericSeries(values: ReadonlyArray<number | null | undefined>): {
  count: number;
  missingCount: number;
  sum: number | null;
  avg: number | null;
  min: number | null;
  max: number | null;
} {
  let count = 0;
  let missingCount = 0;
  let sum = 0;
  let min: number | null = null;
  let max: number | null = null;

  for (const raw of values) {
    if (raw === null || raw === undefined || !Number.isFinite(raw)) {
      missingCount += 1;
      continue;
    }
    count += 1;
    sum += raw;
    min = min === null ? raw : Math.min(min, raw);
    max = max === null ? raw : Math.max(max, raw);
  }

  if (count === 0) {
    return { count: 0, missingCount, sum: null, avg: null, min: null, max: null };
  }

  return {
    count,
    missingCount,
    sum: Math.round(sum * 10000) / 10000,
    avg: Math.round((sum / count) * 10000) / 10000,
    min,
    max,
  };
}

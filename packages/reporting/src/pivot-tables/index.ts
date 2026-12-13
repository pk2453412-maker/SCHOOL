import { computeWeightedPercentage, sumExactBigInt } from "@arclivo/analytics";

export interface PivotTableInput {
  rows: ReadonlyArray<Record<string, unknown>>;
  rowDimension: string;
  columnDimension: string;
  valueMeasure: string;
  aggregation: "SUM" | "MONEY_SUM" | "WEIGHTED_PERCENT" | "COUNT";
  numeratorField?: string;
  denominatorField?: string;
  maxCells?: number;
}

export interface PivotTableOutput {
  rowKeys: string[];
  columnKeys: string[];
  cells: Record<string, Record<string, number | string | null>>;
  rowTotals: Record<string, number | string | null>;
  columnTotals: Record<string, number | string | null>;
  grandTotal: number | string | null;
}

/**
 * Generates cross-tab pivot summaries while preserving underlying numerators and
 * denominators for percentages so row/column/grand totals never average unequal percentages.
 */
export function buildPivotTable(input: PivotTableInput): PivotTableOutput {
  const maxCells = Math.min(input.maxCells ?? 2500, 10000);
  const rowKeysSet = new Set<string>();
  const colKeysSet = new Set<string>();

  for (const r of input.rows) {
    rowKeysSet.add(String(r[input.rowDimension] ?? "Unspecified"));
    colKeysSet.add(String(r[input.columnDimension] ?? "Unspecified"));
  }

  const rowKeys = [...rowKeysSet].sort();
  const columnKeys = [...colKeysSet].sort();

  if (rowKeys.length * columnKeys.length > maxCells) {
    throw new Error(
      `PIVOT_SIZE_LIMIT: Pivot grid size (${rowKeys.length}x${columnKeys.length}) exceeds safe cell ceiling (${maxCells}). Apply narrower filters.`,
    );
  }

  type Bucket = Record<string, unknown>[];
  const cellBuckets = new Map<string, Bucket>();
  const rowBuckets = new Map<string, Bucket>();
  const colBuckets = new Map<string, Bucket>();

  for (const r of input.rows) {
    const rk = String(r[input.rowDimension] ?? "Unspecified");
    const ck = String(r[input.columnDimension] ?? "Unspecified");
    const cellKey = `${rk}|||${ck}`;

    if (!cellBuckets.has(cellKey)) cellBuckets.set(cellKey, []);
    cellBuckets.get(cellKey)!.push(r);

    if (!rowBuckets.has(rk)) rowBuckets.set(rk, []);
    rowBuckets.get(rk)!.push(r);

    if (!colBuckets.has(ck)) colBuckets.set(ck, []);
    colBuckets.get(ck)!.push(r);
  }

  const aggregateBucket = (bucket: ReadonlyArray<Record<string, unknown>>): number | string | null => {
    if (bucket.length === 0) return null;
    switch (input.aggregation) {
      case "COUNT":
        return bucket.length;
      case "MONEY_SUM":
        return sumExactBigInt(bucket.map((r) => r[input.valueMeasure] as bigint | number | string | null)).toString();
      case "SUM":
        return Math.round(bucket.reduce((acc, r) => acc + (Number(r[input.valueMeasure] ?? 0) || 0), 0) * 100) / 100;
      case "WEIGHTED_PERCENT": {
        const numKey = input.numeratorField ?? "numerator";
        const denKey = input.denominatorField ?? "denominator";
        return computeWeightedPercentage(
          bucket.map((r) => ({
            numerator: r[numKey] as number | null | undefined,
            denominator: r[denKey] as number | null | undefined,
          })),
        ).percentage;
      }
    }
  };

  const cells: Record<string, Record<string, number | string | null>> = {};
  const rowTotals: Record<string, number | string | null> = {};
  const columnTotals: Record<string, number | string | null> = {};

  for (const rk of rowKeys) {
    cells[rk] = {};
    for (const ck of columnKeys) {
      cells[rk]![ck] = aggregateBucket(cellBuckets.get(`${rk}|||${ck}`) ?? []);
    }
    rowTotals[rk] = aggregateBucket(rowBuckets.get(rk) ?? []);
  }

  for (const ck of columnKeys) {
    columnTotals[ck] = aggregateBucket(colBuckets.get(ck) ?? []);
  }

  return {
    rowKeys,
    columnKeys,
    cells,
    rowTotals,
    columnTotals,
    grandTotal: aggregateBucket(input.rows),
  };
}

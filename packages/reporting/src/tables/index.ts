import { computeSafePercentage, computeWeightedPercentage, sumExactBigInt } from "@arclivo/analytics";

export interface ReportTableColumnSpec {
  key: string;
  label: string;
  format?: "TEXT" | "NUMBER" | "MONEY_INR" | "PERCENT" | "DATE";
  numeratorField?: string;
  denominatorField?: string;
}

export interface GroupedSummaryResult {
  headers: string[];
  rows: Array<Record<string, string | number | null>>;
  grandTotals: Record<string, string | number | null>;
}

export function formatTabularCellValue(
  raw: unknown,
  format: ReportTableColumnSpec["format"] = "TEXT",
): string {
  if (raw === null || raw === undefined || raw === "") return "—";
  if (format === "MONEY_INR") {
    const minor = typeof raw === "bigint" ? raw : BigInt(Math.trunc(Number(raw)));
    const sign = minor < 0n ? "-" : "";
    const abs = minor < 0n ? -minor : minor;
    const major = abs / 100n;
    const paise = abs % 100n;
    return `${sign}INR ${major.toLocaleString("en-IN")}.${paise.toString().padStart(2, "0")}`;
  }
  if (format === "PERCENT") {
    const n = Number(raw);
    return Number.isFinite(n) ? `${n.toFixed(2)}%` : "—";
  }
  if (format === "NUMBER") {
    const n = Number(raw);
    return Number.isFinite(n) ? n.toLocaleString("en-IN") : "—";
  }
  if (format === "DATE") {
    const d = raw instanceof Date ? raw : new Date(String(raw));
    return Number.isNaN(d.getTime()) ? String(raw) : d.toISOString().slice(0, 10);
  }
  return String(raw);
}

export function buildGroupedSummaryTable(
  records: ReadonlyArray<Record<string, unknown>>,
  columns: ReadonlyArray<ReportTableColumnSpec>,
): GroupedSummaryResult {
  const grandTotals: Record<string, string | number | null> = {};

  for (const col of columns) {
    if (col.format === "MONEY_INR") {
      const exact = sumExactBigInt(records.map((r) => r[col.key] as bigint | number | string | null | undefined));
      grandTotals[col.key] = exact.toString();
    } else if (col.format === "PERCENT" && col.numeratorField && col.denominatorField) {
      const weighted = computeWeightedPercentage(
        records.map((r) => ({
          numerator: r[col.numeratorField!] as number | null | undefined,
          denominator: r[col.denominatorField!] as number | null | undefined,
        })),
      );
      grandTotals[col.key] = weighted.percentage;
    } else if (col.format === "PERCENT") {
      const weighted = computeSafePercentage(
        records.reduce((acc, r) => acc + (Number(r[col.key] ?? 0) || 0), 0),
        records.length * 100,
      );
      grandTotals[col.key] = weighted.percentage;
    } else if (col.format === "NUMBER") {
      grandTotals[col.key] = records.reduce((acc, r) => acc + (Number(r[col.key] ?? 0) || 0), 0);
    } else {
      grandTotals[col.key] = "Total";
    }
  }

  return {
    headers: columns.map((c) => c.label),
    rows: records.map((r) => {
      const clean: Record<string, string | number | null> = {};
      for (const col of columns) {
        const val = r[col.key];
        clean[col.key] = typeof val === "bigint" ? val.toString() : ((val ?? null) as string | number | null);
      }
      return clean;
    }),
    grandTotals,
  };
}

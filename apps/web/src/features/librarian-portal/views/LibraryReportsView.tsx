"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, FileSpreadsheet, RotateCcw } from "lucide-react";
import { downloadLibraryFile, formatMinorCurrency, libraryFetch, type LibraryRecord } from "../LibraryClientApi";
import {
  LibraryEmptyState,
  LibraryErrorState,
  LibraryMetric,
  LibraryPageHeader,
  LibrarySection,
  LibrarySkeleton,
  useLibraryT,
} from "../LibrarianPrimitives";

type ReportData = {
  schoolName: string;
  currencyCode: string;
  fromDate: string;
  toDate: string;
  inventory: {
    titles: number;
    totalCopies: number;
    available: number;
    onLoan: number;
    reserved: number;
    damaged: number;
    underRepair: number;
    lost: number;
    withdrawn: number;
    acquisitionTotalMinor: string;
  };
  circulation: {
    issuedInRange: number;
    returnedInRange: number;
    overdueActive: number;
    accruedOverdueFineMinor: string;
    quotedFinesInRangeMinor: string;
    memberTypeCounts: Record<string, number>;
    dailyTrend: Array<{ date: string; issued: number; returned: number }>;
    popularTitles: Array<{ title: string; loans: number }>;
  };
  categories: Array<{ name: string; copyCount: number }>;
};

export function LibraryReportsView() {
  const { t, locale } = useLibraryT();
  const [libraries, setLibraries] = useState<LibraryRecord[]>([]);
  const [libraryId, setLibraryId] = useState("");
  const [fromDate, setFromDate] = useState(() => new Date(Date.now() - 29 * 86_400_000).toISOString().slice(0, 10));
  const [toDate, setToDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [report, setReport] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const libs = await libraryFetch<{ libraries: LibraryRecord[] }>("/api/v1/school/library/libraries");
      setLibraries(libs.libraries);
      const params = new URLSearchParams();
      if (libraryId) params.set("libraryId", libraryId);
      if (fromDate) params.set("fromDate", fromDate);
      if (toDate) params.set("toDate", toDate);
      const res = await libraryFetch<{ report: ReportData }>(`/api/v1/school/library/reports?${params.toString()}`);
      setReport(res.report);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load library reports.");
    } finally {
      setLoading(false);
    }
  }, [libraryId, fromDate, toDate]);

  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);

  async function handleExport(format: "csv" | "pdf", type: string) {
    setExporting(true);
    setError(null);
    try {
      const params = new URLSearchParams({ format, type });
      if (libraryId) params.set("libraryId", libraryId);
      if (fromDate) params.set("fromDate", fromDate);
      if (toDate) params.set("toDate", toDate);
      await downloadLibraryFile(
        `/api/v1/school/library/reports/export?${params.toString()}`,
        `library-${type}-report.${format}`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Export failed.");
    } finally {
      setExporting(false);
    }
  }

  const maxDaily = Math.max(
    1,
    ...(report?.circulation.dailyTrend.map((d) => Math.max(d.issued, d.returned)) ?? [1]),
  );
  const maxCat = Math.max(1, ...(report?.categories.map((c) => c.copyCount) ?? [1]));

  return (
    <div className="space-y-5">
      <LibraryPageHeader
        eyebrow={t("Library Operations")}
        title={t("Reports & Analytics")}
        subtitle="Real inventory, circulation, category, popular-title, and fine-quote reports with UTF-8 CSV and PDF export."
        action={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={exporting}
              onClick={() => void handleExport("csv", "summary")}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-border bg-card px-3 text-xs font-medium hover:bg-muted disabled:opacity-50"
            >
              <FileSpreadsheet className="size-3.5 text-primary" aria-hidden="true" />
              CSV
            </button>
            <button
              type="button"
              disabled={exporting}
              onClick={() => void handleExport("pdf", "summary")}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
            >
              <Download className="size-3.5" aria-hidden="true" />
              PDF Summary
            </button>
          </div>
        }
      />

      <div className="flex flex-wrap items-end gap-3 rounded-[10px] border border-border bg-card p-3.5 text-xs">
        <label className="grid gap-1 font-medium">
          Library
          <select value={libraryId} onChange={(e) => setLibraryId(e.target.value)} className="h-9 rounded-md border border-input bg-background px-3 font-normal">
            <option value="">All authorized libraries</option>
            {libraries.map((lib) => (
              <option key={lib.id} value={lib.id}>{lib.name}</option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 font-medium">
          From date
          <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="h-9 rounded-md border border-input bg-background px-3 font-normal" />
        </label>
        <label className="grid gap-1 font-medium">
          To date
          <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="h-9 rounded-md border border-input bg-background px-3 font-normal" />
        </label>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-background px-3 font-medium hover:bg-muted"
        >
          <RotateCcw className="size-3.5" aria-hidden="true" />
          Apply
        </button>
      </div>

      {error ? <LibraryErrorState message={error} onRetry={() => void load()} /> : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <LibraryMetric label="Total Titles" value={report?.inventory.titles ?? null} loading={loading} error={Boolean(error && !report)} />
        <LibraryMetric
          label="Total Copies"
          value={report?.inventory.totalCopies ?? null}
          meta={report ? `${report.inventory.available} available · ${report.inventory.onLoan} on loan` : undefined}
          loading={loading}
          error={Boolean(error && !report)}
        />
        <LibraryMetric
          label="Issued in Period"
          value={report?.circulation.issuedInRange ?? null}
          meta={report ? `${report.circulation.returnedInRange} returned` : undefined}
          loading={loading}
          error={Boolean(error && !report)}
        />
        <LibraryMetric
          label="Acquisition Cost"
          value={report ? formatMinorCurrency(report.inventory.acquisitionTotalMinor, report.currencyCode, locale) : null}
          meta="Recorded copy purchase cost"
          loading={loading}
          error={Boolean(error && !report)}
        />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-7">
          <LibrarySection
            title="Daily circulation trend"
            meta={report ? `${report.fromDate} to ${report.toDate}` : undefined}
            actionLabel="Export CSV"
            onAction={() => void handleExport("csv", "circulation")}
          >
            {loading ? (
              <LibrarySkeleton rows={4} />
            ) : !report || report.circulation.dailyTrend.length === 0 ? (
              <LibraryEmptyState title="No circulation in this period" description="Adjust the date range to inspect issue and return activity." />
            ) : (
              <div className="space-y-2.5">
                <div className="flex items-center gap-4 text-[11px] text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5"><span className="inline-block size-2.5 rounded-sm bg-primary" />Issued</span>
                  <span className="inline-flex items-center gap-1.5"><span className="inline-block size-2.5 rounded-sm bg-[var(--success)]/70" />Returned</span>
                </div>
                <div className="flex h-44 items-end gap-2 overflow-x-auto pb-1">
                  {report.circulation.dailyTrend.map((d) => (
                    <div key={d.date} className="flex min-w-[34px] flex-1 flex-col items-center gap-1">
                      <div className="flex h-36 w-full items-end justify-center gap-1">
                        <div
                          title={`Issued: ${d.issued}`}
                          className="w-3 rounded-t-sm bg-primary"
                          style={{ height: `${Math.max(4, Math.round((d.issued / maxDaily) * 100))}%` }}
                        />
                        <div
                          title={`Returned: ${d.returned}`}
                          className="w-3 rounded-t-sm bg-[var(--success)]/70"
                          style={{ height: `${Math.max(4, Math.round((d.returned / maxDaily) * 100))}%` }}
                        />
                      </div>
                      <span className="tabular-nums text-[10px] text-muted-foreground">{d.date.slice(5)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </LibrarySection>
        </div>

        <div className="min-w-0 lg:col-span-5">
          <LibrarySection
            title="Inventory by category"
            actionLabel="Export CSV"
            onAction={() => void handleExport("csv", "categories")}
          >
            {loading ? (
              <LibrarySkeleton rows={5} />
            ) : !report || report.categories.length === 0 ? (
              <LibraryEmptyState title="No category data" description="Assign categories to editions to view distribution." />
            ) : (
              <ul className="space-y-2.5 text-xs">
                {report.categories.slice(0, 8).map((cat) => (
                  <li key={cat.name} className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-medium text-foreground">{cat.name}</span>
                      <span className="tabular-nums shrink-0 text-muted-foreground">{cat.copyCount} copies</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${Math.round((cat.copyCount / maxCat) * 100)}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </LibrarySection>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <LibrarySection
          title="Popular titles"
          actionLabel="Export PDF"
          onAction={() => void handleExport("pdf", "popular")}
        >
          {loading ? (
            <LibrarySkeleton rows={4} />
          ) : !report || report.circulation.popularTitles.length === 0 ? (
            <LibraryEmptyState title="No borrowing data" description="Top borrowed titles for the selected period appear here." />
          ) : (
            <ul className="divide-y divide-border text-xs">
              {report.circulation.popularTitles.map((tRow, i) => (
                <li key={`${tRow.title}-${i}`} className="flex items-center justify-between gap-3 py-2">
                  <span className="truncate font-medium text-foreground">{i + 1}. {tRow.title}</span>
                  <span className="tabular-nums shrink-0 text-muted-foreground">{tRow.loans} loans</span>
                </li>
              ))}
            </ul>
          )}
        </LibrarySection>

        <LibrarySection title="Inventory condition & loss summary">
          {loading || !report ? (
            <LibrarySkeleton rows={4} />
          ) : (
            <dl className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
              {[
                ["Available", report.inventory.available],
                ["On Loan", report.inventory.onLoan],
                ["Reserved", report.inventory.reserved],
                ["Damaged", report.inventory.damaged],
                ["Under Repair", report.inventory.underRepair],
                ["Lost", report.inventory.lost],
              ].map(([label, val]) => (
                <div key={String(label)} className="rounded-md border border-border bg-background p-2.5">
                  <dt className="text-[11px] text-muted-foreground">{label}</dt>
                  <dd className="tabular-nums mt-0.5 text-lg font-semibold text-foreground">{val}</dd>
                </div>
              ))}
            </dl>
          )}
        </LibrarySection>
      </div>
    </div>
  );
}

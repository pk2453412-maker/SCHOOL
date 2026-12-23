"use client";

import { useCallback, useEffect, useState } from "react";
import { Info, RotateCcw } from "lucide-react";
import { formatMinorCurrency, formatShortDate, libraryFetch, type LibraryRecord } from "../LibraryClientApi";
import {
  LibraryEmptyState,
  LibraryErrorState,
  LibraryMetric,
  LibraryPageHeader,
  LibrarySection,
  LibrarySkeleton,
  LibraryStatusIndicator,
  useLibraryT,
} from "../LibrarianPrimitives";

type FinesResponse = {
  currencyCode: string;
  postingStatus: string;
  returnedQuotesTotalMinor: string;
  accruedOverdueTotalMinor: string;
  returnedQuotes: Array<{
    id: string;
    bookTitle: string;
    accessionNumber: string;
    membershipNo: string;
    memberType: string;
    memberName: string;
    dueAt: string;
    returnedAt: string | null;
    amountMinor: string;
  }>;
  accruedOverdue: Array<{
    id: string;
    bookTitle: string;
    accessionNumber: string;
    membershipNo: string;
    memberType: string;
    memberName: string;
    dueAt: string;
    overdueDaysAfterGrace: number;
    estimatedFineMinor: string;
  }>;
};

export function LibraryFinesView() {
  const { t, locale } = useLibraryT();
  const [libraries, setLibraries] = useState<LibraryRecord[]>([]);
  const [libraryId, setLibraryId] = useState("");
  const [data, setData] = useState<FinesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (libId?: string) => {
    setLoading(true);
    setError(null);
    try {
      const libs = await libraryFetch<{ libraries: LibraryRecord[] }>("/api/v1/school/library/libraries");
      setLibraries(libs.libraries);
      const q = libId ? `?libraryId=${encodeURIComponent(libId)}` : "";
      const res = await libraryFetch<FinesResponse>(`/api/v1/school/library/fines${q}`);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load fine quotes.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => load(libraryId || undefined));
  }, [libraryId, load]);

  return (
    <div className="space-y-5">
      <LibraryPageHeader
        eyebrow={t("Members & Policy")}
        title={t("Fines & Quotes")}
        subtitle="Policy-calculated overdue fine quotes for review. Estimates are clearly separated from posted accounting charges."
        action={
          <div className="flex flex-wrap gap-2">
            <select
              aria-label="Filter by library"
              value={libraryId}
              onChange={(e) => setLibraryId(e.target.value)}
              className="h-9 rounded-md border border-input bg-card px-3 text-xs"
            >
              <option value="">All libraries</option>
              {libraries.map((lib) => (
                <option key={lib.id} value={lib.id}>{lib.name}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => void load(libraryId || undefined)}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-border bg-card px-3 text-xs font-medium hover:bg-muted"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              Refresh
            </button>
          </div>
        }
      />

      <div className="flex items-start gap-2.5 rounded-md border border-border bg-[var(--library-surface-subtle)] px-3.5 py-2.5 text-xs text-muted-foreground">
        <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
        <p>
          <strong className="font-medium text-foreground">Accounting boundary:</strong> These amounts are informational policy quotes — they are <strong>not</strong> posted as fee invoices, collected revenue, or accounting journals. Settlements and waivers remain under Accountant authorization.
        </p>
      </div>

      {error ? <LibraryErrorState message={error} onRetry={() => void load(libraryId || undefined)} /> : null}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <LibraryMetric
          label="Returned loan quotes"
          value={data ? formatMinorCurrency(data.returnedQuotesTotalMinor, data.currencyCode, locale) : null}
          meta={`${data?.returnedQuotes.length ?? 0} returned loans with policy quote`}
          loading={loading}
          error={Boolean(error && !data)}
        />
        <LibraryMetric
          label="Accrued overdue estimates"
          value={data ? formatMinorCurrency(data.accruedOverdueTotalMinor, data.currencyCode, locale) : null}
          meta={`${data?.accruedOverdue.length ?? 0} active overdue loans`}
          tone={data && BigInt(data.accruedOverdueTotalMinor) > 0n ? "warning" : "default"}
          loading={loading}
          error={Boolean(error && !data)}
        />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <LibrarySection title="Active overdue estimates">
          {loading ? (
            <LibrarySkeleton rows={4} />
          ) : !data || data.accruedOverdue.length === 0 ? (
            <LibraryEmptyState title="No accrued estimates" description="Active overdue loans carrying a non-zero fine rate appear here." />
          ) : (
            <ul className="divide-y divide-border text-xs">
              {data.accruedOverdue.map((row) => (
                <li key={row.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-foreground">{row.bookTitle}</p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {row.memberName} ({row.membershipNo}) · {row.overdueDaysAfterGrace}d past grace
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="tabular-nums font-semibold text-foreground">{formatMinorCurrency(row.estimatedFineMinor, data.currencyCode, locale)}</p>
                    <LibraryStatusIndicator label="Estimate" tone="warning" />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </LibrarySection>

        <LibrarySection title="Returned loan quotes">
          {loading ? (
            <LibrarySkeleton rows={4} />
          ) : !data || data.returnedQuotes.length === 0 ? (
            <LibraryEmptyState title="No returned quotes" description="Fine quotes recorded at return time appear here." />
          ) : (
            <ul className="divide-y divide-border text-xs">
              {data.returnedQuotes.map((row) => (
                <li key={row.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-foreground">{row.bookTitle}</p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {row.memberName} · Returned {formatShortDate(row.returnedAt, locale)}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="tabular-nums font-semibold text-foreground">{formatMinorCurrency(row.amountMinor, data.currencyCode, locale)}</p>
                    <LibraryStatusIndicator label="Quoted" tone="neutral" />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </LibrarySection>
      </div>
    </div>
  );
}

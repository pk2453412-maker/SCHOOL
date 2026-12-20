"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, RotateCcw } from "lucide-react";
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

type OverdueItem = {
  id: string;
  libraryName: string;
  bookTitle: string;
  categoryName: string | null;
  accessionNumber: string;
  barcode: string;
  memberName: string;
  membershipNo: string;
  memberType: string;
  issuedAt: string;
  dueAt: string;
  elapsedDays: number;
  overdueDaysAfterGrace: number;
  estimatedFineMinor: string;
  currencyCode: string;
  agingBucket: "1-7" | "8-30" | "31+";
};

type OverdueResponse = {
  currencyCode: string;
  items: OverdueItem[];
  aging: { days1to7: number; days8to30: number; days31Plus: number };
  totalEstimatedMinor: string;
};

export function LibraryOverdueView() {
  const { t, locale } = useLibraryT();
  const [libraries, setLibraries] = useState<LibraryRecord[]>([]);
  const [libraryId, setLibraryId] = useState("");
  const [data, setData] = useState<OverdueResponse | null>(null);
  const [bucket, setBucket] = useState<"ALL" | "1-7" | "8-30" | "31+">("ALL");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async (libId?: string) => {
    setLoading(true);
    setError(null);
    try {
      const libs = await libraryFetch<{ libraries: LibraryRecord[] }>("/api/v1/school/library/libraries");
      setLibraries(libs.libraries);
      const q = libId ? `?libraryId=${encodeURIComponent(libId)}` : "";
      const res = await libraryFetch<OverdueResponse>(`/api/v1/school/library/loans/overdue${q}`);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load overdue loans.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => load(libraryId || undefined));
  }, [libraryId, load]);

  async function handleReturn(item: OverdueItem) {
    setBusyId(item.id);
    setError(null);
    setNotice(null);
    try {
      await libraryFetch(`/api/v1/school/library/loans/${item.id}/return`, {
        method: "POST",
        body: { condition: "GOOD" },
      });
      setNotice(`Returned ${item.accessionNumber}. Any fine quote is informational and not posted as an accounting charge.`);
      await load(libraryId || undefined);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not return loan.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleMarkLost(item: OverdueItem) {
    if (!window.confirm(`Mark "${item.bookTitle}" (${item.accessionNumber}) as LOST?`)) return;
    setBusyId(item.id);
    setError(null);
    setNotice(null);
    try {
      await libraryFetch(`/api/v1/school/library/loans/${item.id}/mark-lost`, {
        method: "POST",
        body: { notes: "Marked lost from Overdue workspace." },
      });
      setNotice(`Marked ${item.accessionNumber} as LOST. Inventory and circulation history preserved.`);
      await load(libraryId || undefined);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not mark loan lost.");
    } finally {
      setBusyId(null);
    }
  }

  const visible = (data?.items ?? []).filter((i) => bucket === "ALL" || i.agingBucket === bucket);

  return (
    <div className="space-y-5">
      <LibraryPageHeader
        eyebrow={t("Circulation")}
        title={t("Overdue Books")}
        subtitle="Past-due active loans grouped by overdue duration with policy-based fine estimates (future and due-today loans excluded)."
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

      {error ? <LibraryErrorState message={error} onRetry={() => void load(libraryId || undefined)} /> : null}
      {notice ? (
        <div role="status" className="rounded-md border border-[var(--success)]/30 bg-[var(--accent)] px-3.5 py-2.5 text-xs font-medium text-[var(--accent-foreground)]">
          {notice}
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <LibraryMetric label="1–7 days overdue" value={data?.aging.days1to7 ?? null} tone={data && data.aging.days1to7 > 0 ? "warning" : "default"} loading={loading} error={Boolean(error && !data)} />
        <LibraryMetric label="8–30 days overdue" value={data?.aging.days8to30 ?? null} tone={data && data.aging.days8to30 > 0 ? "warning" : "default"} loading={loading} error={Boolean(error && !data)} />
        <LibraryMetric label="31+ days overdue" value={data?.aging.days31Plus ?? null} tone={data && data.aging.days31Plus > 0 ? "error" : "default"} loading={loading} error={Boolean(error && !data)} />
        <LibraryMetric
          label="Estimated quotes"
          value={data ? formatMinorCurrency(data.totalEstimatedMinor, data.currencyCode, locale) : null}
          meta="Informational estimate"
          loading={loading}
          error={Boolean(error && !data)}
        />
      </div>

      <LibrarySection title="Overdue follow-up queue" meta={`${visible.length} loans`}>
        <div className="mb-3 flex flex-wrap gap-1.5">
          {(["ALL", "1-7", "8-30", "31+"] as const).map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => setBucket(b)}
              className={`min-h-8 rounded-md border px-3 text-xs font-medium ${
                bucket === b
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background text-muted-foreground hover:bg-muted"
              }`}
            >
              {b === "ALL" ? "All buckets" : `${b} days`}
            </button>
          ))}
        </div>

        {loading ? (
          <LibrarySkeleton rows={5} />
        ) : visible.length === 0 ? (
          <LibraryEmptyState
            title="No overdue loans"
            description="Loans whose due date has passed appear here automatically."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead className="border-b border-border text-[11px] font-medium text-muted-foreground">
                <tr>
                  <th className="py-2 pr-3">Book / Copy</th>
                  <th className="py-2 pr-3">Borrower</th>
                  <th className="py-2 pr-3">Due Date</th>
                  <th className="py-2 pr-3">Overdue</th>
                  <th className="py-2 pr-3">Est. Quote</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {visible.map((item) => (
                  <tr key={item.id} className="hover:bg-[var(--library-surface-subtle)]">
                    <td className="py-2.5 pr-3">
                      <p className="font-medium text-foreground">{item.bookTitle}</p>
                      <p className="tabular-nums font-mono text-[11px] text-muted-foreground">{item.accessionNumber}</p>
                    </td>
                    <td className="py-2.5 pr-3">
                      <p className="font-medium text-foreground">{item.memberName}</p>
                      <p className="text-[11px] text-muted-foreground">{item.membershipNo} · {item.memberType}</p>
                    </td>
                    <td className="tabular-nums py-2.5 pr-3 text-muted-foreground">{formatShortDate(item.dueAt, locale)}</td>
                    <td className="py-2.5 pr-3">
                      <LibraryStatusIndicator
                        label={`${item.elapsedDays}d overdue`}
                        tone={item.elapsedDays > 30 ? "error" : "warning"}
                      />
                    </td>
                    <td className="tabular-nums py-2.5 pr-3 font-medium text-foreground">
                      {formatMinorCurrency(item.estimatedFineMinor, item.currencyCode, locale)}
                    </td>
                    <td className="py-2.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => void handleReturn(item)}
                          className="inline-flex h-7 items-center gap-1 rounded border border-border bg-background px-2 text-[11px] font-medium hover:bg-muted disabled:opacity-50"
                        >
                          <CheckCircle2 className="size-3 text-[var(--success)]" aria-hidden="true" />
                          Return
                        </button>
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => void handleMarkLost(item)}
                          className="inline-flex h-7 items-center gap-1 rounded border border-border bg-background px-2 text-[11px] font-medium text-[var(--destructive)] hover:bg-muted disabled:opacity-50"
                        >
                          <AlertTriangle className="size-3" aria-hidden="true" />
                          Mark lost
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </LibrarySection>
    </div>
  );
}

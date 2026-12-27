"use client";

import { useCallback, useEffect, useState } from "react";
import { filterLoans, loanFilters, type LoanFilter } from "@arclivo/portal-core";
import { BookMarked, RefreshCw } from "lucide-react";
import { portalApi } from "@arclivo/api-client";
import { useParentContext } from "../ParentContextProvider";
import { formatParentDate, formatParentMoney } from "../parent-portal-config";
import {
  ParentEmptyState,
  ParentErrorState,
  ParentPageHeader,
  ParentSection,
  ParentSkeleton,
  ParentStatusIndicator,
  useParentT,
} from "../ParentPrimitives";

type LibraryPayload = {
  studentId: string;
  hasMembership: boolean;
  loans: Array<{
    id: string;
    bookTitle: string;
    barcode: string;
    status: string;
    issuedAt: string;
    dueAt: string;
    returnedAt: string | null;
    isOverdue: boolean;
    fineQuotedMinor: string;
    renewalCount: number;
    canRenew: boolean;
  }>;
};

export function ParentLibraryView() {
  const { t, locale } = useParentT();
  const { activeChild } = useParentContext();
  const [data, setData] = useState<LibraryPayload | null>(null);
  const [filter, setFilter] = useState<LoanFilter>("All");
  const [search, setSearch] = useState("");
  const loans = filterLoans(data?.loans ?? [], filter, search);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [renewingId, setRenewingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const retry = useCallback(() => setReloadTick((n) => n + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    if (!activeChild) {
      void Promise.resolve().then(() => {
        if (signal.aborted) return;
        setData(null);
        setLoading(false);
        setError(false);
      });
      return () => controller.abort();
    }

    void Promise.resolve().then(() => {
      if (signal.aborted) return;
      setLoading(true);
      setError(false);
      setNotice(null);
      portalApi
        .get<LibraryPayload>(
          `/api/v1/school/self-service/parent/library?studentId=${encodeURIComponent(activeChild.id)}`,
          { signal },
        )
        .then((payload) => {
          if (!signal.aborted) {
            setData(payload);
            setLoading(false);
          }
        })
        .catch(() => {
          if (!signal.aborted) {
            setData(null);
            setError(true);
            setLoading(false);
          }
        });
    });

    return () => controller.abort();
  }, [activeChild, reloadTick]);

  const handleRenew = async (loanId: string) => {
    if (!activeChild || renewingId) return;
    setRenewingId(loanId);
    setNotice(null);
    try {
      const result = await portalApi.post<{ dueAt: string }>(
        `/api/v1/school/self-service/parent/library/loans/${encodeURIComponent(loanId)}/renew`,
        { studentId: activeChild.id },
      );
      setNotice(t("Renewed") + " · " + t("Due") + " " + formatParentDate(result.dueAt, locale));
      setReloadTick((n) => n + 1);
    } catch (cause) {
      setNotice(cause instanceof Error ? cause.message : "Could not renew this loan.");
    } finally {
      setRenewingId(null);
    }
  };

  return (
    <div className="max-w-4xl space-y-5">
      <ParentPageHeader
        title={t("Library")}
        subtitle={
          activeChild
            ? `Borrowed books, due dates, and fines for ${activeChild.name}.`
            : "Library borrowing history."
        }
      />

      {notice ? (
        <p
          role="status"
          className="border-border bg-card text-foreground rounded-md border px-3.5 py-2.5 text-xs font-medium"
        >
          {notice}
        </p>
      ) : null}

      {data?.hasMembership ? (
        <>
          <div className="parent-academic-tabs" role="group" aria-label="Loan status">
            {loanFilters.map((f) => (
              <button
                type="button"
                key={f}
                aria-pressed={filter === f}
                onClick={() => setFilter(f)}
              >
                {t(f)} <span>{filterLoans(data.loans, f).length}</span>
              </button>
            ))}
          </div>
          <div className="parent-academic-controls">
            <input
              type="search"
              placeholder={t("Search title or barcode")}
              aria-label={t("Search title or barcode")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </>
      ) : null}
      <ParentSection title="Borrowing Activity" meta={String(loans.length)}>
        {loading ? (
          <ParentSkeleton rows={4} />
        ) : error ? (
          <ParentErrorState message="Could not load library borrowing history." onRetry={retry} />
        ) : !data?.hasMembership ? (
          <ParentEmptyState
            title="No active library membership"
            description="Library books and renewal options appear here once a student library membership is activated."
          />
        ) : data.loans.length === 0 ? (
          <ParentEmptyState
            title="No borrowed books"
            description="There are currently no issued or returned books on this account."
          />
        ) : !loans.length ? (
          <ParentEmptyState title={t("No matching books")} />
        ) : (
          <ul className="divide-border divide-y">
            {loans.map((loan) => {
              const fineMinor = BigInt(loan.fineQuotedMinor || "0");
              return (
                <li
                  key={loan.id}
                  className="flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="bg-accent text-accent-foreground mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-md">
                      <BookMarked className="size-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-foreground truncate text-sm font-medium">
                        {loan.bookTitle}
                      </p>
                      <p className="text-muted-foreground text-xs tabular-nums">
                        Code {loan.barcode} · Issued {formatParentDate(loan.issuedAt, locale)} · Due{" "}
                        {formatParentDate(loan.dueAt, locale)}
                      </p>
                      {loan.returnedAt ? (
                        <p className="text-primary text-xs">
                          {t("Returned")} · {formatParentDate(loan.returnedAt, locale)}
                        </p>
                      ) : null}
                      {fineMinor > 0n ? (
                        <p className="text-xs font-medium text-[var(--destructive)] tabular-nums">
                          Recorded fine: {formatParentMoney(fineMinor)}
                        </p>
                      ) : null}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <ParentStatusIndicator
                      label={
                        loan.isOverdue
                          ? "Overdue"
                          : loan.status === "ACTIVE"
                            ? "Borrowed"
                            : loan.status.replace(/_/g, " ")
                      }
                      tone={
                        loan.isOverdue ? "error" : loan.status === "ACTIVE" ? "accent" : "neutral"
                      }
                    />
                    {loan.canRenew ? (
                      <button
                        type="button"
                        disabled={!!renewingId}
                        onClick={() => void handleRenew(loan.id)}
                        className="border-border bg-background text-foreground hover:bg-muted inline-flex min-h-11 items-center gap-1 rounded-md border px-2.5 text-xs font-medium disabled:opacity-50"
                      >
                        <RefreshCw className="size-3" aria-hidden="true" />
                        {renewingId === loan.id ? "Requesting…" : "Renew"}
                      </button>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </ParentSection>
    </div>
  );
}

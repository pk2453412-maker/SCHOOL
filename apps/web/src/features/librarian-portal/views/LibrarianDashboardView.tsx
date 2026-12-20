"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  BookOpen,
  BookmarkCheck,
  Briefcase,
  Clock,
  Layers,
  Plus,
  Search,
  Users,
} from "lucide-react";
import { portalApi } from "@arclivo/api-client";
import { formatLibraryDate, getLibraryGreetingKey } from "../librarian-portal-config";
import {
  LibraryEmptyState,
  LibraryErrorState,
  LibraryMetric,
  LibrarySection,
  LibrarySkeleton,
  LibraryStatusIndicator,
  useLibraryT,
} from "../LibrarianPrimitives";

type RecentLoan = {
  id: string;
  status: string;
  issuedAt: string;
  dueAt: string;
  returnedAt: string | null;
  bookTitle: string;
  accessionNumber: string;
  barcode: string;
  membershipNo: string;
  memberType: string;
};

type LibraryOverviewPayload = {
  overview: {
    libraries: number;
    titles?: number;
    copies: number;
    availableCopies: number;
    lostOrDamagedCopies?: number;
    activeLoans: number;
    overdueLoans: number;
    dueToday?: number;
    issuedToday?: number;
    returnedToday?: number;
    readyReservations: number;
    waitingReservations?: number;
    activeMembers?: number;
    recentLoans?: RecentLoan[];
  };
};

export function LibrarianDashboardView({
  schoolName,
  staffName,
  branchName,
  sessionName,
  timezone = "Asia/Kolkata",
}: {
  schoolName: string;
  staffName: string;
  branchName: string | null;
  sessionName: string | null;
  timezone?: string;
}) {
  const { t, locale } = useLibraryT();
  const [data, setData] = useState<LibraryOverviewPayload["overview"] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  const retry = useCallback(() => setReloadTick((n) => n + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    void Promise.resolve().then(() => {
      if (signal.aborted) return;
      setLoading(true);
      setError(false);
      portalApi
        .get<LibraryOverviewPayload>("/api/v1/school/library/overview", { signal })
        .then((payload) => {
          if (!signal.aborted) {
            setData(payload.overview);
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
  }, [reloadTick]);

  const greetingKey = getLibraryGreetingKey(timezone);
  const firstName = staffName.trim().split(/\s+/)[0] || "Librarian";

  const quickActions = [
    { label: t("Issue Book"), href: "/portal/library/issue", icon: ArrowLeftRight, primary: true },
    { label: t("Search Catalog"), href: "/portal/library/catalog", icon: Search, primary: false },
    { label: t("Barcode Labels"), href: "/portal/library/barcodes", icon: Layers, primary: false },
    { label: t("Overdue Books"), href: "/portal/library/overdue", icon: Clock, primary: false },
    { label: t("Book Acquisition"), href: "/portal/library/acquisition", icon: Plus, primary: false },
    { label: t("Find Member"), href: "/portal/library/members", icon: Users, primary: false },
  ];

  const attentionItems = data
    ? [
        data.overdueLoans > 0
          ? {
              id: "overdue",
              title: `${data.overdueLoans} overdue ${data.overdueLoans === 1 ? "loan" : "loans"}`,
              detail: "Follow up on past-due returns.",
              href: "/portal/library/overdue",
              tone: "error" as const,
            }
          : null,
        (data.dueToday ?? 0) > 0
          ? {
              id: "due-today",
              title: `${data.dueToday} ${data.dueToday === 1 ? "book" : "books"} due today`,
              detail: "Expected back at the circulation desk today.",
              href: "/portal/library/issue",
              tone: "warning" as const,
            }
          : null,
        data.readyReservations > 0
          ? {
              id: "res-ready",
              title: `${data.readyReservations} ready ${data.readyReservations === 1 ? "reservation" : "reservations"}`,
              detail: "Reserved copies awaiting member collection.",
              href: "/portal/library/reservations",
              tone: "accent" as const,
            }
          : null,
        (data.waitingReservations ?? 0) > 0
          ? {
              id: "res-waiting",
              title: `${data.waitingReservations} waiting ${data.waitingReservations === 1 ? "reservation" : "reservations"}`,
              detail: "Queued requests waiting for returned copies.",
              href: "/portal/library/reservations",
              tone: "accent" as const,
            }
          : null,
        (data.lostOrDamagedCopies ?? 0) > 0
          ? {
              id: "condition",
              title: `${data.lostOrDamagedCopies} lost / damaged / repair ${data.lostOrDamagedCopies === 1 ? "copy" : "copies"}`,
              detail: "Review physical copy condition in inventory.",
              href: "/portal/library/lost-damaged",
              tone: "warning" as const,
            }
          : null,
      ].filter((x): x is NonNullable<typeof x> => Boolean(x))
    : [];

  const recentLoans = data?.recentLoans ?? [];

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Compact operational desk header */}
      <header className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 space-y-1">
          <p className="break-words text-xs font-medium text-muted-foreground sm:truncate">
            {[schoolName, branchName, sessionName].filter(Boolean).join(" · ")}
          </p>
          <h1 className="text-[26px] leading-tight font-semibold tracking-tight text-foreground sm:text-[28px]">
            {t(greetingKey)}, {firstName}
          </h1>
        </div>

        <Link
          href="/portal/employee"
          className="inline-flex min-h-9 shrink-0 items-center gap-2 rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <Briefcase className="size-3.5 text-primary" aria-hidden="true" />
          {t("Employee Self-Service")}
        </Link>
      </header>

      {/* Primary Quick Actions Bar */}
      <section aria-label={t("Quick Actions")} className="flex flex-wrap gap-2">
        {quickActions.map((qa) => {
          const Icon = qa.icon;
          return (
            <Link
              key={qa.label}
              href={qa.href}
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none ${
                qa.primary
                  ? "border-primary bg-primary text-primary-foreground hover:opacity-90"
                  : "border-border bg-card text-foreground hover:border-primary/40 hover:bg-accent/50"
              }`}
            >
              <Icon className="size-3.5 shrink-0" aria-hidden="true" />
              <span>{qa.label}</span>
            </Link>
          );
        })}
      </section>

      {/* Primary Inventory & Circulation KPIs (clearly distinguishing Titles vs Physical Copies) */}
      <section aria-label="Library overview metrics" className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        <LibraryMetric
          label={t("Book Titles")}
          value={data?.titles ?? null}
          meta={t("Unique catalog titles")}
          href="/portal/library/catalog"
          loading={loading}
          error={error}
          onRetry={retry}
        />
        <LibraryMetric
          label={t("Physical Copies")}
          value={data ? data.copies : null}
          meta={data ? `${data.availableCopies} available` : "Inventory"}
          href="/portal/library/copies"
          loading={loading}
          error={error}
          onRetry={retry}
        />
        <LibraryMetric
          label={t("Active Loans")}
          value={data ? data.activeLoans : null}
          meta={data?.dueToday !== undefined ? `${data.dueToday} due today` : "Checked out"}
          href="/portal/library/issue"
          loading={loading}
          error={error}
          onRetry={retry}
        />
        <LibraryMetric
          label={t("Overdue Loans")}
          value={data ? data.overdueLoans : null}
          meta={t("Past due date")}
          href="/portal/library/overdue"
          tone={data && data.overdueLoans > 0 ? "error" : "default"}
          loading={loading}
          error={error}
          onRetry={retry}
        />
        <LibraryMetric
          label={t("Ready Reservations")}
          value={data ? data.readyReservations : null}
          meta={data?.waitingReservations !== undefined ? `${data.waitingReservations} waiting` : "Awaiting pickup"}
          href="/portal/library/reservations"
          tone={data && data.readyReservations > 0 ? "warning" : "default"}
          loading={loading}
          error={error}
          onRetry={retry}
        />
        <LibraryMetric
          label={t("Active Members")}
          value={data?.activeMembers ?? null}
          meta={t("Students & staff")}
          href="/portal/library/members"
          loading={loading}
          error={error}
          onRetry={retry}
        />
      </section>

      {/* Main Asymmetric Operational Layout */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Recent Circulation Feed */}
        <div className="min-w-0 lg:col-span-7">
          <LibrarySection
            title={t("Recent Circulation")}
            meta={t("Latest authorized issue and return transactions")}
            actionLabel={t("Issue & Return")}
            actionHref="/portal/library/issue"
          >
            {loading ? (
              <LibrarySkeleton rows={5} />
            ) : error ? (
              <LibraryErrorState message="Could not load recent circulation activity." onRetry={retry} />
            ) : recentLoans.length === 0 ? (
              <LibraryEmptyState
                title="No circulation activity yet"
                description="Books issued or returned at the circulation desk will appear here."
                action={
                  <Link
                    href="/portal/library/issue"
                    className="inline-flex min-h-8 items-center gap-1 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-muted"
                  >
                    Open Issue & Return
                  </Link>
                }
              />
            ) : (
              <ul className="divide-y divide-border">
                {recentLoans.map((loan) => (
                  <li
                    key={loan.id}
                    className="flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="flex min-w-0 items-start gap-2.5">
                      <BookOpen className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                      <div className="min-w-0 space-y-0.5">
                        <p className="truncate text-sm font-medium text-foreground">{loan.bookTitle}</p>
                        <p className="tabular-nums text-xs leading-snug text-muted-foreground">
                          {loan.accessionNumber} · {loan.membershipNo} ({loan.memberType}) · Due{" "}
                          <span className="whitespace-nowrap">{formatLibraryDate(loan.dueAt, locale)}</span>
                        </p>
                      </div>
                    </div>
                    <LibraryStatusIndicator
                      label={t(
                        loan.status === "RETURNED"
                          ? "Returned"
                          : loan.status === "LOST"
                            ? "Lost"
                            : "Active",
                      )}
                      tone={
                        loan.status === "RETURNED"
                          ? "success"
                          : loan.status === "LOST"
                            ? "error"
                            : "accent"
                      }
                    />
                  </li>
                ))}
              </ul>
            )}
          </LibrarySection>
        </div>

        {/* Right: Today's Activity + Needs Attention */}
        <div className="min-w-0 space-y-5 lg:col-span-5">
          <LibrarySection title={t("Today's Desk Activity")}>
            {loading ? (
              <LibrarySkeleton rows={3} />
            ) : error || !data ? (
              <LibraryErrorState message="Could not load today's desk totals." onRetry={retry} />
            ) : (
              <dl className="grid grid-cols-3 gap-2 text-center sm:gap-3">
                <div className="rounded-md border border-border bg-background px-1.5 py-3 sm:px-2">
                  <dt className="text-[11px] leading-tight text-muted-foreground">{t("Issued Today")}</dt>
                  <dd className="tabular-nums mt-1 text-xl font-semibold text-foreground">
                    {data.issuedToday ?? "—"}
                  </dd>
                </div>
                <div className="rounded-md border border-border bg-background px-1.5 py-3 sm:px-2">
                  <dt className="text-[11px] leading-tight text-muted-foreground">{t("Returned Today")}</dt>
                  <dd className="tabular-nums mt-1 text-xl font-semibold text-[var(--success)]">
                    {data.returnedToday ?? "—"}
                  </dd>
                </div>
                <div className="rounded-md border border-border bg-background px-1.5 py-3 sm:px-2">
                  <dt className="text-[11px] leading-tight text-muted-foreground">{t("Due Today")}</dt>
                  <dd className="tabular-nums mt-1 text-xl font-semibold text-[var(--warning)]">
                    {data.dueToday ?? "—"}
                  </dd>
                </div>
              </dl>
            )}
          </LibrarySection>

          <LibrarySection title={t("Needs Attention")}>
            {loading ? (
              <LibrarySkeleton rows={3} />
            ) : error ? (
              <LibraryErrorState message="Could not load attention items." onRetry={retry} />
            ) : attentionItems.length === 0 ? (
              <LibraryEmptyState
                title="All caught up"
                description="Overdue loans, due-today returns, ready reservations, and damaged copies appear here."
              />
            ) : (
              <ul className="divide-y divide-border">
                {attentionItems.map((item) => (
                  <li key={item.id} className="py-2.5 first:pt-0 last:pb-0">
                    <Link
                      href={item.href}
                      className="group flex items-start justify-between gap-2.5 rounded-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                    >
                      <div className="flex min-w-0 items-start gap-2.5">
                        {item.tone === "error" ? (
                          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-[var(--destructive)]" aria-hidden="true" />
                        ) : item.tone === "warning" ? (
                          <Clock className="mt-0.5 size-4 shrink-0 text-[var(--warning)]" aria-hidden="true" />
                        ) : (
                          <BookmarkCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-foreground group-hover:text-primary">
                            {item.title}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">{item.detail}</p>
                        </div>
                      </div>
                      <ArrowRight
                        className="mt-0.5 size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </LibrarySection>
        </div>
      </div>
    </div>
  );
}

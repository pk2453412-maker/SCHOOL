"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BookMarked,
  BookmarkCheck,
  CalendarDays,
  ChevronRight,
  CircleAlert,
  Clock,
  Inbox,
  LogOut,
  RotateCcw,
  Search,
} from "lucide-react";
import { portalApi } from "@arclivo/api-client";
import { libraryDeskDate, type LibraryOverview } from "@arclivo/portal-core";
import {
  LibraryEmptyState,
  LibraryErrorState,
  LibrarySkeleton,
  useLibraryT,
} from "../LibrarianPrimitives";

export function DeskSearch() {
  const { t } = useLibraryT();
  return (
    <form role="search" action="/portal/library/catalog" className="desk-search">
      <button type="submit" aria-label={t("Search Catalog")}>
        <Search size={17} />
      </button>
      <input
        name="search"
        type="search"
        maxLength={100}
        aria-label={t("Search Catalog")}
        placeholder={t("Search books, members or barcodes")}
      />
    </form>
  );
}

const activity = [
  ["issuedToday", "Issued Today", "Issued", LogOut, "blue"],
  ["returnedToday", "Returned Today", "Returned", Inbox, "green"],
  ["dueToday", "Due Today", "Due Today", Clock, "amber"],
  ["overdueLoans", "Overdue", "Overdue", CircleAlert, "red"],
] as const;
const attention = [
  ["overdueLoans", "Overdue Books", "overdue", CircleAlert, "red"],
  ["readyReservations", "Ready for pickup", "reservations", BookmarkCheck, "green"],
  ["lostOrDamagedCopies", "Lost & Damaged", "lost-damaged", AlertTriangle, "amber"],
  ["waitingReservations", "Waiting reservations", "reservations", Clock, "blue"],
] as const;
const collection = [
  ["titles", "Book Titles", "catalog"],
  ["copies", "Physical Copies", "copies"],
  ["activeMembers", "Active Members", "members"],
  ["availableCopies", "Available", "copies"],
] as const;

export function LibrarianDashboardView({
  schoolName,
  staffName,
  branchName,
  sessionName,
  timezone = "Asia/Kolkata",
  permissions,
}: {
  schoolName: string;
  staffName: string;
  branchName: string | null;
  sessionName: string | null;
  timezone?: string;
  permissions: readonly string[];
}) {
  const { t, locale, language } = useLibraryT();
  const [data, setData] = useState<LibraryOverview | null>(null);
  const [failed, setFailed] = useState(false);
  const [tick, refresh] = useState(0);
  const allowed = permissions.includes("library.view");
  useEffect(() => {
    if (!allowed) return;
    const controller = new AbortController();
    const { signal } = controller;
    let pending = false;
    const load = () => {
      if (document.hidden || signal.aborted || pending) return;
      pending = true;
      void portalApi
        .get<{ overview: LibraryOverview }>("/api/v1/school/library/overview", { signal })
        .then(({ overview }) => {
          if (!signal.aborted) {
            setData({ ...overview, asOf: overview.asOf ?? new Date().toISOString() });
            setFailed(false);
          }
        })
        .catch(() => {
          if (!signal.aborted) {
            setData(null);
            setFailed(true);
          }
        })
        .finally(() => {
          pending = false;
        });
    };
    load();
    const timer = window.setInterval(load, 60000);
    document.addEventListener("visibilitychange", load);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
    };
  }, [allowed, tick]);

  if (!allowed || data?.libraries === 0)
    return <LibraryEmptyState title={t("Library access unavailable")} />;
  if (failed)
    return (
      <LibraryErrorState
        message={t("Could not load the library desk.")}
        onRetry={() => {
          setFailed(false);
          refresh((n) => n + 1);
        }}
      />
    );
  if (!data) return <LibrarySkeleton rows={6} />;
  const zone = data.timezone || timezone;
  const { greeting, date } = libraryDeskDate(
    { timezone: zone, asOf: data.asOf },
    language,
  );
  const first = staffName.trim().split(/\s+/)[0] || t("Library Desk");
  const issue = permissions.includes("library.issue");
  const returns = permissions.includes("library.return");
  const asOf = new Date(data.asOf);
  const recent = data.recentLoans ?? [];
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: zone });
  const number = (n: number) => n?.toLocaleString(locale) ?? "—";

  return (
    <div className="library-desk">
      <header className="desk-welcome">
        <p>
          <CalendarDays size={15} />
          {date}
        </p>
        <h1>
          {t(greeting)}, <span>{first}</span>
        </h1>
        <span className="sr-only">
          {[schoolName, branchName, sessionName].filter(Boolean).join(" · ")}
        </span>

      </header>
      <div className="desk-mobile">
        <DeskSearch />
      </div>
      {(issue || returns) && (
        <div className="desk-actions">
          {issue && (
            <Link href="/portal/library/issue#issue">
              <LogOut size={17} />
              {t("Issue Book")}
            </Link>
          )}
          {returns && (
            <Link href="/portal/library/issue#return">
              <RotateCcw size={17} />
              {t("Return Book")}
            </Link>
          )}
        </div>
      )}
      <div className="desk-mobile desk-heading">
        <h2>{t("Today")}</h2>
        <Link href="/portal/library/issue#history">
          {t("All loans")}
          <ChevronRight size={15} />
        </Link>
      </div>
      <dl className="desk-box desk-totals">
        {activity.map(([key, label, short, Icon, color]) => (
          <div key={key} data-tone={color}>
            <dt>
              <Icon size={20} />
              <span className="desk-wide">{t(label)}</span>
              <span className="desk-mobile">{t(short)}</span>
            </dt>
            <dd>{number(data[key])}</dd>
          </div>
        ))}
      </dl>
      <div className="desk-grid">
        <section className="desk-box desk-feed">
          <div className="desk-heading">
            <h2>{t("Recent Circulation")}</h2>
            <Link href="/portal/library/issue#history">
              {t("View all")}
              <ChevronRight size={15} />
            </Link>
          </div>
          {!recent.length && <LibraryEmptyState title={t("No circulation yet")} />}
          {recent.map((loan, i) => {
            const at = new Date(loan.returnedAt ?? loan.issuedAt);
            const status =
              loan.status === "RETURNED" ? "Returned" : loan.status === "LOST" ? "Lost" : "Issued";
            const sameDay = day.format(at) === day.format(asOf);
            return (
              <div className="desk-row" key={loan.id}>
                <span
                  className="desk-symbol"
                  data-tone={["blue", "amber", "red", "green", "purple"][i % 5]}
                >
                  <BookMarked size={17} />
                </span>
                <div>
                  <strong>{loan.bookTitle}</strong>
                  <small>
                    {loan.membershipNo} · {loan.accessionNumber}
                  </small>
                </div>
                <span
                  className="desk-pill"
                  data-tone={status === "Returned" ? "green" : status === "Lost" ? "red" : "blue"}
                >
                  {t(status)}
                </span>
                <time dateTime={at.toISOString()}>
                  {at.toLocaleString(locale, {
                    timeZone: zone,
                    ...(sameDay
                      ? { hour: "numeric", minute: "2-digit" }
                      : { day: "numeric", month: "short" }),
                  })}
                </time>
              </div>
            );
          })}
        </section>
        <section className="desk-box desk-alerts">
          <div className="desk-heading">
            <h2>{t("Needs Attention")}</h2>
          </div>
          {attention.map(([key, label, path, Icon, color]) =>
            key === "waitingReservations" && !data[key] ? null : (
              <Link
                className="desk-row"
                key={key}
                data-tone={color}
                href={"/portal/library/" + path}
              >
                <Icon size={18} />
                <span>{t(label)}</span>
                <b>{number(data[key])}</b>
                <ChevronRight size={15} />
              </Link>
            ),
          )}
        </section>
        <section className="desk-box desk-collection">
          <div className="desk-heading">
            <h2>{t("Collection")}</h2>
            <Link href="/portal/library/catalog">
              {t("Catalog")}
              <ArrowRight size={15} />
            </Link>
          </div>
          <div>
            {collection.map(([key, label, path]) => (
              <Link key={key} href={"/portal/library/" + path}>
                <b>{number(data[key])}</b>
                {t(label)}
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

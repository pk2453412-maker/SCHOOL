"use client";
import { useState } from "react";
import { buildQueryPath } from "@arclivo/api-client";
import { formatDeskFine } from "@arclivo/portal-core";
import { useLibraryT } from "../LibrarianPrimitives";
import { downloadLibraryFile } from "../LibraryClientApi";
import { base } from "./CollectionForms";
import { Results, Row, Numbers, useAction, useRecords, type DeskAccess } from "./OperationControls";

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

export function LibraryReportsView(ctx: DeskAccess) {
  const { t, locale } = useLibraryT(),
    action = useAction();
  const [dates, set] = useState<Record<string, string>>({}),
    [type, select] = useState("summary");
  const query = useRecords<{ report: ReportData }>(ctx, "/reports", dates),
    report = query.data?.report,
    c = report?.circulation,
    i = report?.inventory;
  const max = Math.max(
    1,
    ...(c?.dailyTrend.map((day) => Math.max(day.issued, day.returned)) ?? []),
  );
  return (
    <>
      <section className="bk-card">
        <form
          className="op-grid"
          key={report?.fromDate + String(report?.toDate)}
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            set({ fromDate: String(data.get("fromDate")), toDate: String(data.get("toDate")) });
          }}
        >
          <label>
            {t("From date")}
            <input
              name="fromDate"
              type="date"
              required
              defaultValue={dates.fromDate ?? report?.fromDate}
            />
          </label>
          <label>
            {t("To date")}
            <input
              name="toDate"
              type="date"
              required
              defaultValue={dates.toDate ?? report?.toDate}
            />
          </label>
          <button className="bk-primary">{t("Apply dates")}</button>
        </form>
        {ctx.canExport && report && (
          <div className="op-actions">
            <select aria-label={t("Report")} value={type} onChange={(e) => select(e.target.value)}>
              {Object.entries({
                summary: "Summary",
                circulation: "Daily circulation",
                popular: "Popular titles",
                categories: "Categories",
              }).map(([key, name]) => (
                <option key={key} value={key}>
                  {t(name)}
                </option>
              ))}
            </select>
            {["csv", "pdf"].map((format) => (
              <button
                key={format}
                disabled={action.busy}
                onClick={() =>
                  void action.run(
                    () =>
                      downloadLibraryFile(
                        buildQueryPath(base + "/reports/export", {
                          libraryId: ctx.library.id,
                          fromDate: report.fromDate,
                          toDate: report.toDate,
                          format,
                          type,
                        }),
                        "library-" + type + "." + format,
                      ),
                    false,
                  )
                }
              >
                {t("Download")} {format.toUpperCase()}
              </button>
            ))}
          </div>
        )}
        {action.feedback}
      </section>
      <Results query={query}>
        {report && i && c && (
          <>
            <Numbers
              items={{
                Titles: i.titles,
                Copies: i.totalCopies,
                Available: i.available,
                "On loan": i.onLoan,
                Overdue: c.overdueActive,
              }}
            />
            <section className="bk-card">
              <h2>{t("Daily circulation")}</h2>
              <p>
                {report.fromDate} – {report.toDate} · {t("Issued")} {c.issuedInRange} /{" "}
                {t("Returned")} {c.returnedInRange}
              </p>
              {!c.dailyTrend.length ? (
                <p>{t("No records found")}</p>
              ) : (
                <div className="op-bars">
                  {c.dailyTrend.map((d) => (
                    <div key={d.date} title={d.date}>
                      <small>
                        {d.issued} / {d.returned}
                      </small>
                      <i style={{ height: (100 * d.issued) / max }} />
                      <i style={{ height: (100 * d.returned) / max }} />
                      <small>{d.date.slice(5)}</small>
                    </div>
                  ))}
                </div>
              )}
            </section>
            <div className="bk-columns">
              {Object.entries({
                "Popular titles": c.popularTitles.map((r) => [r.title, r.loans] as const),
                Categories: report.categories.map((r) => [r.name, r.copyCount] as const),
                Inventory: Object.entries({
                  Reserved: i.reserved,
                  Damaged: i.damaged,
                  "Under repair": i.underRepair,
                  Lost: i.lost,
                  Withdrawn: i.withdrawn,
                }),
                "Member type": Object.entries(c.memberTypeCounts),
              }).map(([label, rows]) => (
                <section className="bk-card" key={label}>
                  <h3>{t(label)}</h3>
                  {!rows.length && <p>{t("No records found")}</p>}
                  {rows.map(([name, n], idx) => (
                    <Row key={idx} title={label === "Inventory" ? t(name) : name} details={null}>
                      <b>{n}</b>
                    </Row>
                  ))}
                </section>
              ))}
            </div>
            <Numbers
              items={{
                Acquisition: formatDeskFine(i.acquisitionTotalMinor, report.currencyCode, locale),
                "Returned quotes": formatDeskFine(
                  c.quotedFinesInRangeMinor,
                  report.currencyCode,
                  locale,
                ),
                "Accrued overdue": formatDeskFine(
                  c.accruedOverdueFineMinor,
                  report.currencyCode,
                  locale,
                ),
              }}
            />
          </>
        )}
      </Results>
    </>
  );
}

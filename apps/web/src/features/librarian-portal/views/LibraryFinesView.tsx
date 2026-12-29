"use client";
import { useLibraryT } from "../LibrarianPrimitives";
import { Results, Row, useRecords, Numbers, type DeskAccess } from "./OperationControls";
import { formatDeskFine } from "@arclivo/portal-core";
import { formatShortDate } from "../LibraryClientApi";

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

export function LibraryFinesView(ctx: DeskAccess) {
  const { t, locale } = useLibraryT(),
    query = useRecords<FinesResponse>(ctx, "/fines"),
    data = query.data;
  const money = (amount: string) => formatDeskFine(amount, data!.currencyCode, locale);
  return (
    <Results query={query}>
      {data && (
        <>
          <Numbers
            items={{
              "Accrued overdue": money(data.accruedOverdueTotalMinor),
              "Returned quotes": money(data.returnedQuotesTotalMinor),
            }}
          />
          <p>{t("Fines are estimates only. No payment is collected.")}</p>
          {[data.accruedOverdue, data.returnedQuotes].map((list, i) => (
            <section className="bk-card" key={i}>
              <h2>
                {t(i ? "Returned quotes" : "Accrued overdue")} · {list.length}
              </h2>
              {!list.length && <p>{t("No records found")}</p>}
              {list.map((r) => (
                <Row
                  key={r.id}
                  title={r.bookTitle}
                  details={
                    <>
                      {r.memberName} · {r.membershipNo} · {r.accessionNumber}
                      <p>
                        {t("Due date")} · {formatShortDate(r.dueAt, locale)} ·{" "}
                        {"returnedAt" in r
                          ? t("Returned") + " " + formatShortDate(r.returnedAt, locale)
                          : r.overdueDaysAfterGrace + " " + t("days")}
                      </p>
                    </>
                  }
                >
                  <span className="op-tag">
                    {money("amountMinor" in r ? r.amountMinor : r.estimatedFineMinor)}
                  </span>
                </Row>
              ))}
            </section>
          ))}
        </>
      )}
    </Results>
  );
}

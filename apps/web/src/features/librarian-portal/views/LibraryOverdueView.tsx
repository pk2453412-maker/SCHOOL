"use client";
import { useState } from "react";
import { useLibraryT } from "../LibrarianPrimitives";
import { libraryFetch } from "../LibraryClientApi";
import { base } from "./CollectionForms";
import { Results, Row, useAction, type DeskAccess, useRecords, Numbers } from "./OperationControls";
import { deskConditions, circulationLabel, formatDeskFine } from "@arclivo/portal-core";
import { formatShortDate } from "../LibraryClientApi";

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

export function LibraryOverdueView(ctx: DeskAccess) {
  const { t, locale } = useLibraryT(),
    action = useAction(),
    query = useRecords<OverdueResponse>(ctx, "/loans/overdue"),
    data = query.data;
  const [bucket, set] = useState(""),
    [search, find] = useState("");
  const rows = data?.items.filter(
    (r) =>
      (!bucket || bucket === r.agingBucket) &&
      [r.bookTitle, r.memberName, r.membershipNo, r.accessionNumber, r.barcode]
        .join(" ")
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  return (
    <Results query={query}>
      {data && (
        <>
          <Numbers
            items={{
              Overdue: data.items.length,
              "1–7 days": data.aging.days1to7,
              "8–30 days": data.aging.days8to30,
              "31+ days": data.aging.days31Plus,
              "Estimated fines": formatDeskFine(
                data.totalEstimatedMinor,
                data.currencyCode,
                locale,
              ),
            }}
          />
          <section className="bk-card">
            <div className="op-grid">
              <label>
                {t("Search")}
                <input type="search" value={search} onChange={(e) => find(e.target.value)} />
              </label>
              <label>
                {t("Days overdue")}
                <select value={bucket} onChange={(e) => set(e.target.value)}>
                  <option value="">{t("All")}</option>
                  {["1-7", "8-30", "31+"].map((b) => (
                    <option key={b}>{b}</option>
                  ))}
                </select>
              </label>
            </div>
            {action.feedback}
            {!rows?.length && <p>{t("No records found")}</p>}
            {rows?.map((r) => (
              <Row
                key={r.id}
                title={r.bookTitle}
                details={
                  <>
                    {r.memberName} · {r.membershipNo} · {r.accessionNumber}
                    <p>
                      {t("Due date")} · {formatShortDate(r.dueAt, locale)} · {r.elapsedDays}{" "}
                      {t("days")} · {formatDeskFine(r.estimatedFineMinor, r.currencyCode, locale)}
                    </p>
                  </>
                }
              >
                {ctx.returns && (
                  <form
                    className="op-actions"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const condition = new FormData(e.currentTarget).get("condition");
                      if (
                        window.confirm(
                          t("Confirm return") +
                            " · " +
                            r.accessionNumber +
                            " · " +
                            circulationLabel(String(condition), t) +
                            "?",
                        )
                      )
                        void action.run(async () => {
                          await libraryFetch(base + "/loans/" + r.id + "/return", {
                            method: "POST",
                            body: { condition },
                          });
                          return "Book returned";
                        });
                    }}
                  >
                    <select aria-label={t("Condition")} required defaultValue="" name="condition">
                      <option value="">{t("Condition")}</option>
                      {deskConditions.map((s) => (
                        <option key={s} value={s}>
                          {circulationLabel(s, t)}
                        </option>
                      ))}
                    </select>
                    <button className="bk-primary" disabled={action.busy}>
                      {t("Return")}
                    </button>
                    <button
                      type="button"
                      className="op-danger"
                      disabled={action.busy}
                      onClick={() => {
                        if (window.confirm(t("Mark lost") + " · " + r.accessionNumber + "?"))
                          void action.run(async () => {
                            await libraryFetch(base + "/loans/" + r.id + "/mark-lost", {
                              method: "POST",
                              body: { notes: "Marked lost from overdue loans" },
                            });
                            return "Copy updated";
                          });
                      }}
                    >
                      {t("Mark lost")}
                    </button>
                  </form>
                )}
              </Row>
            ))}
          </section>
        </>
      )}
    </Results>
  );
}

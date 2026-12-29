"use client";
import { useState } from "react";
import { useLibraryT } from "../LibrarianPrimitives";
import { libraryFetch } from "../LibraryClientApi";
import { base } from "./CollectionForms";
import { Results, Row, useAction, type DeskAccess, useRows } from "./OperationControls";
import { circulationLabel } from "@arclivo/portal-core";
import Link from "next/link";

type CopyRow = {
  id: string;
  accessionNumber: string;
  barcode: string;
  status: "DAMAGED" | "UNDER_REPAIR" | "LOST" | "WITHDRAWN";
  condition: string;
  rack: string | null;
  shelf: string | null;
  edition: { title: { title: string } };
};

const ISSUE_STATUSES = ["DAMAGED", "UNDER_REPAIR", "LOST", "WITHDRAWN"] as const;

export function LibraryLostDamagedView(ctx: DeskAccess) {
  const { t } = useLibraryT(),
    action = useAction(),
    [status, set] = useState("DAMAGED");
  const query = useRows<CopyRow>(ctx, "copies", { status });
  return (
    <section className="bk-card">
      <div className="bk-line">
        <label>
          {t("Status")}
          <select value={status} onChange={(e) => set(e.target.value)}>
            {ISSUE_STATUSES.map((s) => (
              <option key={s} value={s}>
                {circulationLabel(s, t)}
              </option>
            ))}
          </select>
        </label>
        {ctx.manage && (
          <Link href={"/portal/library/copies?libraryId=" + ctx.library.id}>
            {t("Manage copies")} →
          </Link>
        )}
      </div>
      {action.feedback}
      <Results query={query} empty={!query.rows.length}>
        {query.rows.map((r) => (
          <Row
            key={r.id}
            title={r.edition.title.title}
            details={[
              r.accessionNumber,
              r.barcode,
              r.rack,
              r.shelf,
              circulationLabel(r.condition, t),
            ]
              .filter(Boolean)
              .join(" · ")}
          >
            {ctx.manage && status !== "WITHDRAWN" && (
              <div className="op-actions">
                {Object.entries({
                  AVAILABLE: "Restore copy",
                  ...(r.status === "DAMAGED" ? { UNDER_REPAIR: "Repair" } : {}),
                  WITHDRAWN: "Withdraw",
                }).map(([next, label]) => (
                  <button
                    key={next}
                    disabled={action.busy}
                    className={next === "AVAILABLE" ? "bk-primary" : ""}
                    onClick={() => {
                      if (
                        window.confirm(
                          t(label) +
                            " · " +
                            r.accessionNumber +
                            (next === "AVAILABLE" ? " · " + circulationLabel("GOOD", t) : "") +
                            "?",
                        )
                      )
                        void action.run(async () => {
                          await libraryFetch(base + "/copies/" + r.id, {
                            method: "PATCH",
                            body: {
                              status: next,
                              ...(next === "AVAILABLE" ? { condition: "GOOD" } : {}),
                              reason: r.status + " to " + next,
                            },
                          });
                          return "Copy updated";
                        });
                    }}
                  >
                    {t(label)}
                  </button>
                ))}
              </div>
            )}
          </Row>
        ))}
      </Results>
    </section>
  );
}

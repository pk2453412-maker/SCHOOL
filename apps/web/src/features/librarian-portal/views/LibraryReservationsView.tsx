"use client";
import { useState } from "react";
import { useLibraryT } from "../LibrarianPrimitives";
import { libraryFetch } from "../LibraryClientApi";
import { base } from "./CollectionForms";
import {
  Results,
  Row,
  useAction,
  type DeskAccess,
  useRows,
  Finder,
  field,
} from "./OperationControls";
import { holdStates, holdExpired, circulationLabel, type LibraryHold } from "@arclivo/portal-core";
import { createIdempotencyKey } from "@arclivo/api-client";
export function LibraryReservationsView(ctx: DeskAccess) {
  const { t, locale } = useLibraryT(),
    [status, set] = useState(""),
    [adding, open] = useState(false);
  const action = useAction(),
    query = useRows<LibraryHold>(ctx, "reservations", status ? { status } : {});
  return (
    <>
      <section className="bk-card">
        <div className="bk-line">
          <label>
            {t("Status")}
            <select value={status} onChange={(e) => set(e.target.value)}>
              <option value="">{t("All")}</option>
              {holdStates.map((s) => (
                <option key={s} value={s}>
                  {circulationLabel(s, t)}
                </option>
              ))}
            </select>
          </label>
          {ctx.issue && (
            <button className="bk-primary" disabled={action.busy} onClick={() => open(!adding)}>
              {t(adding ? "Cancel" : "New reservation")}
            </button>
          )}
        </div>
        {action.feedback}
        {ctx.issue && adding && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              void action.run(async () => {
                const memberId = field(data, "memberId"),
                  editionId = field(data, "editionId");
                if (!memberId || !editionId) throw new Error("Choose an edition");
                const { reservation } = await libraryFetch<{ reservation: LibraryHold }>(
                  base + "/reservations",
                  {
                    method: "POST",
                    body: {
                      libraryId: ctx.library.id,
                      memberId,
                      editionId,
                      idempotencyKey: createIdempotencyKey("library-reservation"),
                    },
                  },
                );
                open(false);
                set(reservation.status);
                return t("Reservation saved") + " · " + circulationLabel(reservation.status, t);
              });
            }}
          >
            <fieldset disabled={action.busy}>
              <div className="bk-columns">
                <Finder ctx={ctx} />
                <Finder ctx={ctx} member />
              </div>
              <button className="bk-primary">{t("Reserve book")}</button>
            </fieldset>
          </form>
        )}
        <Results query={query} empty={!query.rows.length}>
          {query.rows.map((row) => {
            const expired = holdExpired(row),
              cancel = expired ? "Release hold" : "Cancel reservation";
            return (
              <Row
                key={row.id}
                title={row.edition.title.title}
                details={
                  <>
                    {[
                      row.member.membershipNo,
                      row.edition.editionLabel,
                      row.copy?.accessionNumber,
                      new Date(row.createdAt).toLocaleDateString(locale, {
                        timeZone: ctx.library.timezone,
                      }),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                    {row.readyUntil && (
                      <p>
                        {t("Collection deadline")} ·{" "}
                        {new Date(row.readyUntil).toLocaleString(locale, {
                          timeZone: ctx.library.timezone,
                        })}
                      </p>
                    )}
                  </>
                }
              >
                <span className="op-tag">
                  {circulationLabel(expired ? "EXPIRED" : row.status, t)}
                </span>
                {ctx.issue && ["WAITING", "READY"].includes(row.status) && (
                  <button
                    disabled={action.busy}
                    onClick={() => {
                      if (window.confirm(t(cancel) + " · " + row.member.membershipNo + "?"))
                        void action.run(async () => {
                          await libraryFetch(base + "/reservations/" + row.id + "/cancel", {
                            method: "POST",
                            body: {},
                          });
                          return "Reservation closed";
                        });
                    }}
                  >
                    {t(cancel)}
                  </button>
                )}
              </Row>
            );
          })}
        </Results>
      </section>
    </>
  );
}

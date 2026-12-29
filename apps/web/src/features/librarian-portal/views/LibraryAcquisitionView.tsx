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
  useRecords,
  Finder,
  field,
} from "./OperationControls";
import {
  receiptItem,
  receiptMethods,
  deskConditions,
  circulationLabel,
  formatDeskFine,
  type LibraryReceipt,
} from "@arclivo/portal-core";
export function LibraryAcquisitionView(ctx: DeskAccess) {
  const { t, locale } = useLibraryT(),
    action = useAction(),
    [serial, reset] = useState(0),
    currency = ctx.library.currencyCode;
  const history = useRecords<{ acquisitions: LibraryReceipt[] }>(ctx, "/acquisitions");
  return (
    <>
      {ctx.manage && currency && (
        <form
          key={serial}
          className="bk-card"
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget),
              get = (key: string) => field(data, key);
            void action.run(async () => {
              const item = receiptItem(
                {
                  editionId: get("editionId"),
                  quantity: get("quantity"),
                  cost: get("cost"),
                  condition: get("condition"),
                  accessionPrefix: get("accessionPrefix"),
                  rack: get("rack"),
                  shelf: get("shelf"),
                },
                currency,
              );
              const result = await libraryFetch<{
                totalCopies: number;
                createdCopies: { accessionNumber: string }[];
              }>(base + "/acquisitions", {
                method: "POST",
                body: {
                  libraryId: ctx.library.id,
                  referenceNo: get("referenceNo"),
                  method: get("method"),
                  receivedDate: get("receivedDate"),
                  supplierOrDonor: get("supplierOrDonor"),
                  notes: get("notes"),
                  items: [item],
                },
              });
              reset((n) => n + 1);
              return [
                t("Receipt saved"),
                result.totalCopies,
                result.createdCopies.map((c) => c.accessionNumber).join(", "),
              ].join(" · ");
            });
          }}
        >
          <h2>{t("Receive copies")}</h2>
          <fieldset disabled={action.busy}>
            <div className="bk-columns">
              <Finder ctx={ctx} />
              <div className="op-stack">
                <label>
                  {t("Reference number")}
                  <input name="referenceNo" maxLength={80} required />
                </label>
                <label>
                  {t("Received date")}
                  <input
                    name="receivedDate"
                    type="date"
                    defaultValue={ctx.library.schoolDate}
                    required
                  />
                </label>
              </div>
            </div>
            <div className="op-grid">
              {[
                ["method", "Method", receiptMethods],
                ["condition", "Condition", deskConditions],
              ].map(([key, label, options]) => (
                <label key={String(key)}>
                  {t(String(label))}
                  <select name={String(key)}>
                    {Array.from(options as readonly string[]).map((s) => (
                      <option key={s} value={s}>
                        {circulationLabel(s, t)}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
              <label>
                {t("Quantity")}
                <input name="quantity" type="number" min="1" max="100" defaultValue="1" required />
              </label>
              <label>
                {t("Unit cost")} ({currency})<input inputMode="decimal" name="cost" />
              </label>
              {Object.entries({
                supplierOrDonor: "Supplier or donor",
                accessionPrefix: "Accession prefix",
                rack: "Rack",
                shelf: "Shelf",
                notes: "Notes",
              }).map(([name, label]) => (
                <label key={name} className={name === "notes" ? "bk-wide" : ""}>
                  {t(label)}
                  <input
                    name={name}
                    defaultValue={name === "accessionPrefix" ? "LIB" : ""}
                    maxLength={name === "accessionPrefix" ? 20 : name === "notes" ? 500 : 80}
                  />
                </label>
              ))}
            </div>
            <button className="bk-primary">{t("Receive copies")}</button>
          </fieldset>
        </form>
      )}
      {action.feedback}
      <section className="bk-card">
        <h2>{t("Recent acquisitions")}</h2>
        <Results query={history} empty={!history.data?.acquisitions.length}>
          {history.data?.acquisitions.map((r) => (
            <Row
              key={r.id}
              title={r.referenceNo}
              details={[r.receivedDate, circulationLabel(r.method, t), r.supplierOrDonor]
                .filter(Boolean)
                .join(" · ")}
            >
              <span>
                {r.totalCopies} {t("Copies")}
              </span>
              <b>{formatDeskFine(r.totalCostMinor, r.currencyCode, locale)}</b>
            </Row>
          ))}
        </Results>
      </section>
    </>
  );
}

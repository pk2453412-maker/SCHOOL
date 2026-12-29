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
  Numbers,
  field,
} from "./OperationControls";
import { LibraryCamera } from "../LibraryCamera";
type Details = {
  knownLost: { title: string; accessionNumber: string }[];
  duplicateScans: string[];
  summary: { knownLostCount: number };
};

type VerificationResult = {
  sessionTitle: string;
  libraryName: string;
  summary: {
    expectedCount: number;
    verifiedCount: number;
    onLoanCount: number;
    pendingCount: number;
    mismatchCount: number;
    unknownCount: number;
    duplicateScanCount: number;
    damagedCount: number;
  };
  missingPending: Array<{
    accessionNumber: string;
    barcode: string;
    title: string;
    status: string;
    rack: string | null;
    shelf: string | null;
  }>;
  locationMismatches: Array<{
    accessionNumber: string;
    barcode: string;
    title: string;
    actualRack: string | null;
    actualShelf: string | null;
  }>;
  unknownCodes: string[];
};

type SessionRow = {
  id: string;
  createdAt: string;
  sessionTitle: string;
  rackScope: string;
  shelfScope: string;
  expectedCount: number;
  verifiedCount: number;
  pendingCount: number;
  mismatchCount: number;
  unknownCount: number;
};

export function LibraryStockVerificationView(ctx: DeskAccess) {
  const { t } = useLibraryT(),
    action = useAction(),
    [scans, set] = useState(""),
    [review, show] = useState<(VerificationResult & Details) | null>(null);
  const query = useRecords<{ sessions: SessionRow[] }>(ctx, "/stock-verification");
  const codes = scans.split(/[\s,;]+/).filter(Boolean);
  return (
    <>
      {ctx.manage && (
        <form
          className="bk-card"
          onChange={() => show(null)}
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            const commitAudit = !!review;
            void action.run(async () => {
              const body = {
                libraryId: ctx.library.id,
                sessionTitle: field(data, "sessionTitle"),
                rackScope: field(data, "rackScope") || undefined,
                shelfScope: field(data, "shelfScope") || undefined,
                notes: field(data, "notes"),
                scannedCodes: codes,
                commitAudit,
              };
              const result = await libraryFetch<VerificationResult & Details>(
                base + "/stock-verification",
                { method: "POST", body },
              );
              if (!commitAudit) {
                show(result);
                return;
              }
              show(null);
              set("");
              return "Verification saved";
            }, commitAudit);
          }}
        >
          <fieldset disabled={action.busy}>
            <div className="op-grid">
              {Object.entries({
                sessionTitle: "Session title",
                rackScope: "Rack",
                shelfScope: "Shelf",
                notes: "Notes",
              }).map(([name, label]) => (
                <label key={name}>
                  {t(label)}
                  <input
                    name={name}
                    required={name === "sessionTitle"}
                    minLength={name === "sessionTitle" ? 2 : 0}
                    maxLength={name === "notes" ? 500 : 80}
                  />
                </label>
              ))}
            </div>
            <LibraryCamera
              disabled={action.busy || codes.length >= 2000}
              onCode={(code) => {
                show(null);
                set((s) => s + "\n" + code);
              }}
            />
            <label>
              {t("Barcode or accession number")} · {codes.length} / 2000
              <textarea value={scans} rows={4} onChange={(e) => set(e.target.value)} required />
            </label>
            {review && (
              <>
                <Numbers
                  items={{
                    Expected: review.summary.expectedCount,
                    Verified: review.summary.verifiedCount,
                    "On loan": review.summary.onLoanCount,
                    Pending: review.summary.pendingCount,
                    "Already lost": review.summary.knownLostCount,
                    "Wrong location": review.summary.mismatchCount,
                    Duplicates: review.summary.duplicateScanCount,
                    Unknown: review.summary.unknownCount,
                    Damaged: review.summary.damagedCount,
                  }}
                />
                {review.missingPending.map((r) => (
                  <Row
                    key={r.accessionNumber}
                    title={r.title}
                    details={[t("Pending"), r.accessionNumber, r.rack, r.shelf]
                      .filter(Boolean)
                      .join(" · ")}
                  />
                ))}
                {review.locationMismatches.map((r) => (
                  <Row
                    key={r.accessionNumber}
                    title={r.title}
                    details={[t("Wrong location"), r.accessionNumber, r.actualRack, r.actualShelf]
                      .filter(Boolean)
                      .join(" · ")}
                  />
                ))}
                {review.unknownCodes.length > 0 && (
                  <p>
                    {t("Unknown")} · {review.unknownCodes.join(", ")}
                  </p>
                )}
                {review.duplicateScans.length > 0 && (
                  <p>
                    {t("Duplicates")} · {review.duplicateScans.join(", ")}
                  </p>
                )}
              </>
            )}
            <button className="bk-primary" disabled={!codes.length || codes.length > 2000}>
              {t(review ? "Save verification" : "Review scans")}
            </button>
          </fieldset>
        </form>
      )}
      {action.feedback}
      <section className="bk-card">
        <h2>{t("Recent sessions")}</h2>
        <Results query={query} empty={!query.data?.sessions.length}>
          {query.data?.sessions.map((r) => (
            <Row
              key={r.id}
              title={r.sessionTitle}
              details={[r.rackScope, r.shelfScope, r.createdAt.slice(0, 10)].join(" · ")}
            >
              <span>
                {r.verifiedCount} / {r.expectedCount} {t("Verified")} · {r.pendingCount}{" "}
                {t("Pending")}
              </span>
            </Row>
          ))}
        </Results>
      </section>
    </>
  );
}

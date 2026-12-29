"use client";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { libraryFetch, type LibraryRecord } from "../LibraryClientApi";
import { useLibraryT } from "../LibrarianPrimitives";
import { LibraryChoice, base } from "./CollectionForms";
import { Results } from "./OperationControls";
import { LibraryAlertsView } from "./LibraryAlertsView";
import { LibraryReservationsView } from "./LibraryReservationsView";
import { LibraryAcquisitionView } from "./LibraryAcquisitionView";
import { LibraryStockVerificationView } from "./LibraryStockVerificationView";
import { LibraryOverdueView } from "./LibraryOverdueView";
import { LibraryFinesView } from "./LibraryFinesView";
import { LibraryLostDamagedView } from "./LibraryLostDamagedView";
import { LibraryReportsView } from "./LibraryReportsView";
import "./collection.css";
import "./operations.css";
const sections = {
  reservations: ["Reservations", LibraryReservationsView],
  overdue: ["Overdue", LibraryOverdueView],
  fines: ["Fines", LibraryFinesView],
  acquisition: ["Acquisition", LibraryAcquisitionView],
  "stock-verification": ["Stock verification", LibraryStockVerificationView],
  "lost-damaged": ["Lost and damaged", LibraryLostDamagedView],
  reports: ["Library reports", LibraryReportsView],
} as const;
export type OperationSection = keyof typeof sections | "notifications";
export function OperationsDesk({
  scope,
  section,
  permissions,
}: {
  scope: string;
  section: OperationSection;
  permissions: readonly string[];
}) {
  const { t } = useLibraryT(),
    client = useQueryClient(),
    [selected, set] = useState("");
  const view = permissions.includes("library.view");
  const query = useQuery({
    queryKey: ["library-operations", scope, "libraries"],
    queryFn: ({ signal }) =>
      libraryFetch<{ libraries: LibraryRecord[] }>(base + "/libraries", { signal }),
    enabled: view && section !== "notifications",
  });
  const libs = query.data?.libraries ?? [],
    library = libs.find((l) => l.id === selected) ?? libs[0];

  if (!view) return <p>{t("Library access unavailable")}</p>;
  if (section === "notifications") return <LibraryAlertsView scope={scope} />;
  const [heading, View] = sections[section];
  return (
    <div className="bk op">
      <header className="bk-line">
        <div className="bk-heading">
          <h1>{t(heading)}</h1>
        </div>
        <div className="bk-line">
          {library && <LibraryChoice libraries={libs} value={library.id} onSelect={set} />}
          <button
            aria-label={t("Refresh")}
            onClick={() =>
              void client.invalidateQueries({ queryKey: ["library-operations", scope] })
            }
          >
            <RefreshCw size={17} />
          </button>
        </div>
      </header>
      <Results query={query} empty={!library}>
        {library && (
          <View
            canExport={permissions.includes("library.export")}
            key={scope + section + library.id}
            scope={scope}
            library={library}
            manage={permissions.includes("library.manage_books")}
            issue={permissions.includes("library.issue")}
            returns={permissions.includes("library.return")}
          />
        )}
      </Results>
    </div>
  );
}

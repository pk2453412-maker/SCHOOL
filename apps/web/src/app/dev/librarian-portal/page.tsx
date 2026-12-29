"use client";

import { useEffect, useSyncExternalStore } from "react";
import { QueryProvider } from "@/providers/query-provider";
import { PortalLocaleProvider } from "@/features/self-service/PortalLocaleProvider";
import { LibrarianPortalShell } from "@/features/librarian-portal/LibrarianPortalShell";
import { CollectionDesk } from "@/features/librarian-portal/views/CollectionDesk";
import { CirculationDesk } from "@/features/librarian-portal/views/CirculationDesk";
import { LibrarianDashboardView } from "@/features/librarian-portal/views/LibrarianDashboardView";
import { LibraryBarcodesView } from "@/features/librarian-portal/views/LibraryBarcodesView";
import { LibraryCategoriesView } from "@/features/librarian-portal/views/LibraryCategoriesView";
import { LibraryLocationsView } from "@/features/librarian-portal/views/LibraryLocationsView";
import {
  OperationsDesk,
  type OperationSection,
} from "@/features/librarian-portal/views/OperationsDesk";

function readParam(name: string, fallback: string): string {
  if (typeof window === "undefined") return fallback;
  return new URLSearchParams(window.location.search).get(name) ?? fallback;
}

const VIEW_PATHS: Record<string, string> = {
  dashboard: "/portal/library",
  catalog: "/portal/library/catalog",
  copies: "/portal/library/copies",
  members: "/portal/library/members",
  issue: "/portal/library/issue",
  categories: "/portal/library/categories",
  locations: "/portal/library/locations",
  barcodes: "/portal/library/barcodes",
  notifications: "/portal/library/notifications",
  reservations: "/portal/library/reservations",
  overdue: "/portal/library/overdue",
  fines: "/portal/library/fines",
  acquisition: "/portal/library/acquisition",
  "stock-verification": "/portal/library/stock-verification",
  "lost-damaged": "/portal/library/lost-damaged",
  reports: "/portal/library/reports",
};

function watchView(update: () => void) {
  window.addEventListener("popstate", update);
  return () => window.removeEventListener("popstate", update);
}
export default function LibrarianPortalDevPreviewPage() {
  const view = useSyncExternalStore(
    watchView,
    () => readParam("view", "dashboard"),
    () => "dashboard",
  );
  const currentPath = VIEW_PATHS[view] ?? "/portal/library";

  useEffect(() => {
    const theme = readParam("theme", "light");
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
      root.style.colorScheme = "dark";
    } else {
      root.classList.remove("dark");
      root.style.colorScheme = "light";
    }
  }, []);

  return (
    <QueryProvider>
      <PortalLocaleProvider>
        <LibrarianPortalShell
          schoolName="Sunrise Public School"
          schoolLogoUrl={null}
          branchName="Main Campus"
          sessionName="2026–27"
          userEmail="librarian@example.com"
          userFullName="Sunita Deshmukh"
          userInitials="SD"
          unreadNotificationCount={3}
          currentPath={currentPath}
        >
          {view === "catalog" || view === "copies" || view === "members" ? (
            <CollectionDesk
              section={view}
              scope="preview"
              search={readParam("search", "")}
              permissions={["library.view", "library.manage_books"]}
            />
          ) : view === "issue" ? (
            <CirculationDesk permissions={["library.view", "library.issue", "library.return"]} />
          ) : view === "categories" ? (
            <LibraryCategoriesView />
          ) : view === "locations" ? (
            <LibraryLocationsView />
          ) : view === "barcodes" ? (
            <LibraryBarcodesView />
          ) : [
              "notifications",
              "reservations",
              "acquisition",
              "overdue",
              "stock-verification",
              "lost-damaged",
              "fines",
              "reports",
            ].includes(view) ? (
            <OperationsDesk
              section={view as OperationSection}
              scope="preview"
              permissions={[
                "library.view",
                "library.issue",
                "library.return",
                "library.manage_books",
                "library.export",
              ]}
            />
          ) : (
            <LibrarianDashboardView
              schoolName="Sunrise Public School"
              staffName="Sunita Deshmukh"
              permissions={["library.view", "library.issue", "library.return"]}
              branchName="Main Campus"
              sessionName="2026–27"
              timezone="Asia/Kolkata"
            />
          )}
        </LibrarianPortalShell>
      </PortalLocaleProvider>
    </QueryProvider>
  );
}

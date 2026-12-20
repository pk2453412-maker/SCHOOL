"use client";

import { useEffect } from "react";
import { QueryProvider } from "@/providers/query-provider";
import { PortalLocaleProvider } from "@/features/self-service/PortalLocaleProvider";
import { LibrarianPortalShell } from "@/features/librarian-portal/LibrarianPortalShell";
import { LibrarianDashboardView } from "@/features/librarian-portal/views/LibrarianDashboardView";
import { LibraryBarcodesView } from "@/features/librarian-portal/views/LibraryBarcodesView";
import { LibraryCategoriesView } from "@/features/librarian-portal/views/LibraryCategoriesView";
import { LibraryLocationsView } from "@/features/librarian-portal/views/LibraryLocationsView";
import { LibraryOverdueView } from "@/features/librarian-portal/views/LibraryOverdueView";
import { LibraryFinesView } from "@/features/librarian-portal/views/LibraryFinesView";
import { LibraryAcquisitionView } from "@/features/librarian-portal/views/LibraryAcquisitionView";
import { LibraryStockVerificationView } from "@/features/librarian-portal/views/LibraryStockVerificationView";
import { LibraryLostDamagedView } from "@/features/librarian-portal/views/LibraryLostDamagedView";
import { LibraryReportsView } from "@/features/librarian-portal/views/LibraryReportsView";

function readParam(name: string, fallback: string): string {
  if (typeof window === "undefined") return fallback;
  return new URLSearchParams(window.location.search).get(name) ?? fallback;
}

const VIEW_PATHS: Record<string, string> = {
  dashboard: "/portal/library",
  categories: "/portal/library/categories",
  locations: "/portal/library/locations",
  barcodes: "/portal/library/barcodes",
  overdue: "/portal/library/overdue",
  fines: "/portal/library/fines",
  acquisition: "/portal/library/acquisition",
  "stock-verification": "/portal/library/stock-verification",
  "lost-damaged": "/portal/library/lost-damaged",
  reports: "/portal/library/reports",
};

export default function LibrarianPortalDevPreviewPage() {
  const view = readParam("view", "dashboard");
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
          {view === "categories" ? (
            <LibraryCategoriesView />
          ) : view === "locations" ? (
            <LibraryLocationsView />
          ) : view === "barcodes" ? (
            <LibraryBarcodesView />
          ) : view === "overdue" ? (
            <LibraryOverdueView />
          ) : view === "fines" ? (
            <LibraryFinesView />
          ) : view === "acquisition" ? (
            <LibraryAcquisitionView />
          ) : view === "stock-verification" ? (
            <LibraryStockVerificationView />
          ) : view === "lost-damaged" ? (
            <LibraryLostDamagedView />
          ) : view === "reports" ? (
            <LibraryReportsView />
          ) : (
            <LibrarianDashboardView
              schoolName="Sunrise Public School"
              staffName="Sunita Deshmukh"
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

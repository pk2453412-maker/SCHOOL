// @vitest-environment jsdom
import fs from "node:fs";
import path from "node:path";
import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { platformNavigation, quickCreate } from "@/features/platform/platform-navigation";
import {
  defaultRoleTemplates,
  filterNavigationByPermissions,
  salesPartnerRoleKey,
} from "@arclivo/permissions";

const state = vi.hoisted(() => ({
  pathname: "/admin",
  actor: {
    userId: "00000000-0000-4000-8000-000000000001",
    platformMembershipId: "00000000-0000-4000-8000-000000000010",
    twoFactorVerifiedAt: new Date(),
  } as {
    userId: string;
    platformMembershipId: string | null;
    twoFactorVerifiedAt: Date | null;
  } | null,
  allowedPermissions: new Set<string>(),
}));

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  usePathname: () => state.pathname,
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  redirect: (target: string) => {
    throw new Error(`NEXT_REDIRECT:${target}`);
  },
}));
vi.mock("next-themes", () => ({
  useTheme: () => ({ setTheme: vi.fn(), theme: "light", resolvedTheme: "light" }),
}));
vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
    [key: string]: unknown;
  }) => React.createElement("a", { href, ...rest }, children),
}));
vi.mock("@/server/authorization-context", () => ({
  getVerifiedPlatformActor: async () => state.actor,
}));
vi.mock("@arclivo/permissions/server", () => ({
  authorizePlatformPermission: vi.fn(async ({ permission }: { permission: string }) => ({
    allowed: state.allowedPermissions.has(permission),
    scope: state.allowedPermissions.has(permission) ? "PLATFORM" : undefined,
  })),
  authorizePlatformPermissionInTransaction: vi.fn(async () => ({ allowed: false })),
}));
vi.mock("@/features/sales/PartnerFinancialWorkspace", () => ({
  AdminPartnerFinanceWorkspace: () => React.createElement("div", null, "Partner Finance Workspace"),
  AdminPayoutBatchesWorkspace: () => React.createElement("div", null, "Payout Batches Workspace"),
  AdminPartnerDisputesWorkspace: () => React.createElement("div", null, "Partner Disputes Workspace"),
}));
vi.mock("@/features/analytics", () => ({
  PlatformAnalyticsSection: ({ view }: { view: string }) =>
    React.createElement("div", null, `Analytics View ${view}`),
}));
vi.mock("@/features/mobile-admin/Phase2AdminPanels", () => ({
  GlobalReleasesPanel: () => React.createElement("div", null, "Global Releases Panel"),
  CreateReleaseWorkflowPanel: () => React.createElement("div", null, "Create Release Workflow Panel"),
  SingleReleaseDetailPanel: ({ releaseId }: { releaseId: string }) =>
    React.createElement("div", null, `Release Detail ${releaseId}`),
  GlobalDistributionSettingsPanel: () => React.createElement("div", null, "Global Distribution Panel"),
}));
vi.mock("@/server/white-label/mobile-apps.service", () => ({
  listMobileAppsOverview: vi.fn(async () => {
    if (!state.allowedPermissions.has("platform.mobile_apps.view")) {
      throw Object.assign(new Error("Forbidden"), { status: 403 });
    }
    return { applications: [] };
  }),
  getSchoolMobileAppDetail: vi.fn(async (_actor: unknown, id: string) => {
    if (!state.allowedPermissions.has("platform.mobile_apps.view")) {
      throw Object.assign(new Error("Forbidden"), { status: 403 });
    }
    if (id === "missing-app") {
      throw Object.assign(new Error("Not found"), { status: 404 });
    }
    return { school: { name: "Demo Academy" } };
  }),
}));

import { PlatformAppShell } from "@/features/platform/platform-app-shell";
import { SchoolAppPrintMaterialsPanel } from "@/features/mobile-admin/SchoolAppPrintMaterialsPanel";
import AdminPartnerCommissionsPage from "@/app/(platform)/admin/commissions/page";
import AdminPartnerWithdrawalsPage from "@/app/(platform)/admin/withdrawals/page";
import AdminPayoutBatchesPage from "@/app/(platform)/admin/payouts/batches/page";
import AdminPartnerFinancialDisputesPage from "@/app/(platform)/admin/commissions/disputes/page";
import PlatformAnalyticsOverviewPage from "@/app/(platform)/admin/analytics/page";
import PlatformRevenueAnalyticsPage from "@/app/(platform)/admin/analytics/revenue/page";
import MobileAppsReleasesPage from "@/app/(platform)/admin/mobile-apps/releases/page";
import PlatformApplicationPrintMaterialsPage from "@/app/(platform)/admin/mobile-apps/posters/page";
import SchoolApplicationPrintMaterialsPage from "@/app/(platform)/admin/mobile-apps/[schoolAppId]/posters/page";

describe("Phase 26 — Platform Admin Website UI, Route Integrity & Permission Gates", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  beforeEach(() => {
    state.pathname = "/admin";
    state.actor = {
      userId: "00000000-0000-4000-8000-000000000001",
      platformMembershipId: "00000000-0000-4000-8000-000000000010",
      twoFactorVerifiedAt: new Date(),
    };
    state.allowedPermissions = new Set();
  });

  it("verifies every navigation item in platformNavigation and quickCreate resolves to an existing Platform page route", () => {
    const repoRoot = fs.existsSync(path.resolve(process.cwd(), "apps/web/src/app/(platform)"))
      ? process.cwd()
      : path.resolve(process.cwd(), "../..");
    const rootDir = path.join(repoRoot, "apps/web/src/app/(platform)");
    const dynamicFallbacks: Array<{ prefix: string; file: string; allowedKeys: string[] }> = [
      {
        prefix: "/admin/billing/workflows/",
        file: path.join(rootDir, "admin/billing/workflows/[operation]/page.tsx"),
        allowedKeys: ["subscription", "invoice", "payment", "plan"],
      },
      {
        prefix: "/admin/create/",
        file: path.join(rootDir, "admin/create/[kind]/page.tsx"),
        allowedKeys: ["branch", "ticket", "article"],
      },
      {
        prefix: "/admin/system/",
        file: path.join(rootDir, "admin/system/[section]/page.tsx"),
        allowedKeys: [
          "health", "servers", "database", "storage", "backups", "restore", "api", "errors",
          "jobs", "security", "logins", "sessions", "audit", "features", "schools",
          "integrations", "maintenance", "alerts", "data", "qa", "releases",
        ],
      },
    ];

    const allHrefs = [
      ...platformNavigation.flatMap((s) => s.items.map((i) => i.href).filter(Boolean) as string[]),
      ...quickCreate.map((q) => q.href),
    ];

    for (const rawHref of allHrefs) {
      const cleanPath = rawHref.split("?")[0]!.split("#")[0]!;
      const directFile = path.join(rootDir, cleanPath.slice(1), "page.tsx");
      const matchedDynamic = dynamicFallbacks.find((d) => cleanPath.startsWith(d.prefix));
      if (fs.existsSync(directFile)) {
        expect(fs.existsSync(directFile)).toBe(true);
      } else {
        expect(matchedDynamic, `Missing route for ${cleanPath}`).toBeDefined();
        const slug = cleanPath.slice(matchedDynamic!.prefix.length);
        expect(matchedDynamic!.allowedKeys).toContain(slug);
        expect(fs.existsSync(matchedDynamic!.file)).toBe(true);
      }
    }
  });

  it("renders PlatformAppShell purely as responsive Website without PWA install or mobile bottom bar for Admin across desktop and mobile widths", () => {
    const adminNav = filterNavigationByPermissions(
      platformNavigation,
      new Set(["platform.schools.view", "platform.analytics.view", "platform.activity.view"]),
    );
    for (const width of [360, 1440]) {
      Object.defineProperty(window, "innerWidth", { writable: true, configurable: true, value: width });
      cleanup();
      const { container } = render(
        <PlatformAppShell
          navigation={adminNav}
          profile={{ name: "Platform Admin", role: "Admin" }}
          showSearch
          showNotifications={false}
        >
          <div>Admin Dashboard Content</div>
        </PlatformAppShell>,
      );
      expect(screen.getByText("Company Admin")).toBeTruthy();
      expect(screen.queryByLabelText("Sales Partner mobile navigation")).toBeNull();
      expect(screen.getByRole("button", { name: "Open navigation" })).toBeTruthy();
      expect(container.querySelector("header")?.className).toContain("flex-wrap");
      expect(container.querySelector("main")?.getAttribute("id")).toBe("company-content");
    }
  });

  it("verifies dashboard sales partner card routes directly to /admin/sales/partners", () => {
    const repoRoot = fs.existsSync(path.resolve(process.cwd(), "apps/web/src/app/(platform)"))
      ? process.cwd()
      : path.resolve(process.cwd(), "../..");
    const adminDashSource = fs.readFileSync(
      path.join(repoRoot, "apps/web/src/app/(platform)/admin/page.tsx"),
      "utf8",
    );
    expect(adminDashSource).toContain('title="Active sales partners"');
    expect(adminDashSource).toContain("const { access: can } = dashboard;");
    expect(adminDashSource).toMatch(/can\.sales && <Metric title="Active sales partners"[^>]*href="\/admin\/sales\/partners"/);
  });

  it("prevents Sales Partner permission set from seeing Admin-only billing/system/school-admin nav items", () => {
    const partnerTemplate = defaultRoleTemplates.find((r) => r.key === salesPartnerRoleKey)!;
    const partnerKeys = new Set(partnerTemplate.permissions.map((p) => p.permissionKey));
    const filtered = filterNavigationByPermissions(platformNavigation, partnerKeys);
    const hrefs = filtered.flatMap((s) => s.items.map((i) => i.href));
    expect(hrefs).not.toContain("/admin/billing");
    expect(hrefs).not.toContain("/admin/schools/new");
    expect(hrefs).not.toContain("/admin/system/backups");
    expect(hrefs).not.toContain("/admin/mobile-apps/releases");
  });

  it("enforces server-side permission gates across commissions, withdrawals, payout batches, disputes, analytics, and releases", async () => {
    state.allowedPermissions = new Set();

    const deniedPages = await Promise.all([
      AdminPartnerCommissionsPage(),
      AdminPartnerWithdrawalsPage(),
      AdminPayoutBatchesPage(),
      AdminPartnerFinancialDisputesPage(),
      PlatformAnalyticsOverviewPage(),
      PlatformRevenueAnalyticsPage(),
      MobileAppsReleasesPage(),
      PlatformApplicationPrintMaterialsPage(),
      SchoolApplicationPrintMaterialsPage({ params: Promise.resolve({ schoolAppId: "app-1" }) }),
    ]);

    for (const element of deniedPages) {
      cleanup();
      render(element);
      expect(screen.queryByText("Partner Finance Workspace")).toBeNull();
      expect(screen.queryByText("Payout Batches Workspace")).toBeNull();
      expect(screen.queryByText("Partner Disputes Workspace")).toBeNull();
      expect(screen.queryByText("Analytics View OVERVIEW")).toBeNull();
      expect(screen.queryByText("Global Releases Panel")).toBeNull();
    }

    state.allowedPermissions = new Set([
      "platform.billing.manage",
      "platform.analytics.view",
      "platform.billing.invoices.view",
      "platform.mobile_apps.manage_releases",
    ]);

    render(await AdminPartnerCommissionsPage());
    expect(screen.getByText("Partner Finance Workspace")).toBeTruthy();
    cleanup();
    render(await PlatformAnalyticsOverviewPage());
    expect(screen.getByText("Analytics View OVERVIEW")).toBeTruthy();
    cleanup();
    render(await MobileAppsReleasesPage());
    expect(screen.getByText("Global Releases Panel")).toBeTruthy();
  });

  it("handles 404 gracefully on school app posters and removes internal placeholder copy from QR preview", async () => {
    state.allowedPermissions = new Set(["platform.mobile_apps.view"]);
    await expect(
      SchoolApplicationPrintMaterialsPage({ params: Promise.resolve({ schoolAppId: "missing-app" }) }),
    ).rejects.toThrow("NEXT_NOT_FOUND");

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ error: { message: "No verified domain" } }), { status: 409 })),
    );
    render(React.createElement(SchoolAppPrintMaterialsPanel, { applicationId: "app-1" }));
    expect(screen.queryByText(/Phase 10/i)).toBeNull();
    expect(screen.getByText(/Destination URL reachability and verified HTTPS domain status/)).toBeTruthy();
  });
});

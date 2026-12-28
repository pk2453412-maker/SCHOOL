"use client";

import { useMemo, useState } from "react";
import { Badge, Button, NativeSelect } from "@arclivo/ui";
import { defaultRoleTemplates } from "@arclivo/permissions";
import {
  resolvePermittedDashboardLayout,
  type DashboardPresetKey,
} from "@/features/dashboard-widgets/dashboard-presets";
import { resolveAvailableQuickActions } from "@/features/dashboard-widgets/quick-actions";
import {
  dashboardWidgetRegistry,
  type DashboardWidgetDefinition,
} from "@/features/dashboard-widgets/widget-registry";
import { resolveAuthorizedERPNavigation } from "@/features/navigation/erp-module-registry";
import { SchoolDashboardWorkspace } from "@/features/school-dashboard/SchoolDashboardWorkspace";
import { SchoolPortalLayout } from "@/features/workspace/SchoolPortalLayout";
import type { ClientSchoolWorkspaceData } from "@/features/workspace/workspace-types";
import type {
  DashboardPayload,
  MetricResult,
  RenderedDashboardWidget,
} from "@/server/dashboard/dashboard.service";

interface DemoSchoolSpec {
  id: string;
  name: string;
  shortName: string;
  code: string;
  slug: string;
  board: string;
  planName: string;
  planStatus: string;
  websiteStatus: string;
  pagesCount: number;
  enquiries: number;
  applications: number;
  accepted: number;
  branches: Array<{ id: string; code: string; name: string; isPrimary: boolean; city: string }>;
}

const DEMO_SCHOOLS: readonly DemoSchoolSpec[] = [
  {
    id: "11111111-1111-4111-8111-111111111101",
    name: "Sunrise Public School",
    shortName: "Sunrise Public",
    code: "DEMO-SUNRISE",
    slug: "sunrise-public-school",
    board: "CBSE",
    planName: "Growth Plan (Demo)",
    planStatus: "ACTIVE",
    websiteStatus: "PUBLISHED",
    pagesCount: 12,
    enquiries: 42,
    applications: 28,
    accepted: 9,
    branches: [
      {
        id: "b101-main",
        code: "SUN-MAIN",
        name: "Sunrise Main Campus",
        isPrimary: true,
        city: "Sampleton",
      },
      {
        id: "b101-north",
        code: "SUN-NTH",
        name: "Sunrise North Wing",
        isPrimary: false,
        city: "Sampleton",
      },
    ],
  },
  {
    id: "11111111-1111-4111-8111-111111111104",
    name: "Green Valley Academy",
    shortName: "Green Valley",
    code: "DEMO-GREENVALLEY",
    slug: "green-valley-academy",
    board: "ICSE",
    planName: "Starter Trial (Demo)",
    planStatus: "TRIALING",
    websiteStatus: "DRAFT",
    pagesCount: 7,
    enquiries: 19,
    applications: 11,
    accepted: 4,
    branches: [
      {
        id: "b104-cedar",
        code: "GVA-MAIN",
        name: "Cedar Grove Campus",
        isPrimary: true,
        city: "Exampleville",
      },
      {
        id: "b104-south",
        code: "GVA-STH",
        name: "South Meadow Campus",
        isPrimary: false,
        city: "Exampleville",
      },
    ],
  },
  {
    id: "11111111-1111-4111-8111-111111111103",
    name: "National Demo School",
    shortName: "National Demo",
    code: "DEMO-NATIONAL",
    slug: "national-demo-school",
    board: "IB / National",
    planName: "Enterprise Plan (Demo)",
    planStatus: "ACTIVE",
    websiteStatus: "PUBLISHED",
    pagesCount: 18,
    enquiries: 64,
    applications: 47,
    accepted: 16,
    branches: [
      {
        id: "b103-hq",
        code: "NDS-HQ",
        name: "Heritage Square Campus",
        isPrimary: true,
        city: "Metroville",
      },
    ],
  },
];

function getTemplatePermissions(roleKey: string): string[] {
  const template = defaultRoleTemplates.find((r) => r.key === roleKey);
  if (!template) return [];
  return template.permissions.map((p) => p.permissionKey);
}

const DEMO_ROLE_PRESETS: Array<{
  key: DashboardPresetKey;
  label: string;
  permissions: readonly string[];
  schoolWide: boolean;
}> = [
  {
    key: "SCHOOL_OWNER",
    label: "School Owner",
    permissions: getTemplatePermissions("SCHOOL_OWNER"),
    schoolWide: true,
  },
  {
    key: "SCHOOL_ADMIN",
    label: "School Admin",
    permissions: getTemplatePermissions("SCHOOL_ADMIN"),
    schoolWide: true,
  },
  {
    key: "PRINCIPAL",
    label: "Principal",
    permissions: getTemplatePermissions("PRINCIPAL"),
    schoolWide: true,
  },
  {
    key: "BRANCH_ADMIN",
    label: "Branch Admin",
    permissions: getTemplatePermissions("BRANCH_ADMIN"),
    schoolWide: false,
  },
  {
    key: "WEBSITE_MANAGER",
    label: "Website Manager",
    permissions: getTemplatePermissions("WEBSITE_MANAGER"),
    schoolWide: true,
  },
  {
    key: "CUSTOM_ROLE",
    label: "Custom Role (Limited Coordinator)",
    permissions: [
      "school.dashboard.view",
      "school.calendar.view",
      "school.tasks.view",
      "school.notifications.view",
      "school.search.use",
    ],
    schoolWide: false,
  },
];

function buildDemoMetric(
  school: DemoSchoolSpec,
  def: DashboardWidgetDefinition,
  branchId: string | null,
): MetricResult {
  const nowIso = new Date().toISOString();
  if (def.implementationStatus === "PLANNED") {
    return {
      status: "UNAVAILABLE",
      reason: def.emptyLabel,
      calculatedAt: nowIso,
      definition: def.description,
    };
  }
  const branchFactor = branchId ? 0.55 : 1;
  switch (def.key) {
    case "school.profile_overview":
      return {
        status: "AVAILABLE",
        value: 83,
        displayValue: "83%",
        subtitle: "5 of 6 demo steps complete",
        calculatedAt: nowIso,
        dateFilterApplied: false,
        definition: def.description,
      };
    case "school.branch_count":
      return {
        status: "AVAILABLE",
        value: branchId ? 1 : school.branches.length,
        displayValue: String(branchId ? 1 : school.branches.length),
        subtitle: branchId ? "Single branch view" : "All authorized demo branches",
        calculatedAt: nowIso,
        dateFilterApplied: false,
        definition: def.description,
      };
    case "school.academic_session_status":
      return {
        status: "AVAILABLE",
        value: 2,
        displayValue: "2026-27",
        subtitle: "Demo session active",
        calculatedAt: nowIso,
        dateFilterApplied: false,
        definition: def.description,
      };
    case "school.user_memberships":
      return {
        status: "AVAILABLE",
        value: 14,
        displayValue: "14",
        subtitle: "2 demo invitations pending",
        calculatedAt: nowIso,
        dateFilterApplied: false,
        definition: def.description,
      };
    case "admissions.enquiry_count":
      return {
        status: "AVAILABLE",
        value: Math.round(school.enquiries * branchFactor),
        displayValue: String(Math.round(school.enquiries * branchFactor)),
        subtitle: "This month (Demo data)",
        calculatedAt: nowIso,
        dateFilterApplied: true,
        definition: def.description,
      };
    case "admissions.application_count":
      return {
        status: "AVAILABLE",
        value: Math.round(school.applications * branchFactor),
        displayValue: String(Math.round(school.applications * branchFactor)),
        subtitle: `${Math.round(school.accepted * branchFactor)} accepted (Demo)`,
        calculatedAt: nowIso,
        dateFilterApplied: true,
        definition: def.description,
      };
    case "admissions.application_status_breakdown":
      return {
        status: "AVAILABLE",
        value: school.applications,
        displayValue: String(school.applications),
        subtitle: "Fictional demo pipeline",
        calculatedAt: nowIso,
        dateFilterApplied: false,
        definition: def.description,
        chartData: [
          { name: "SUBMITTED", value: Math.round(school.applications * 0.45) },
          { name: "UNDER REVIEW", value: Math.round(school.applications * 0.3) },
          { name: "ACCEPTED", value: school.accepted },
        ],
      };
    case "admissions.applications_over_time":
      return {
        status: "AVAILABLE",
        value: school.applications,
        displayValue: String(school.applications),
        subtitle: "Sample weekly intake trend",
        calculatedAt: nowIso,
        dateFilterApplied: true,
        definition: def.description,
        chartData: [
          { label: "Week 1", submitted: 5, accepted: 1 },
          { label: "Week 2", submitted: 9, accepted: 3 },
          { label: "Week 3", submitted: 8, accepted: 2 },
          { label: "Week 4", submitted: Math.max(4, school.applications - 22), accepted: 3 },
        ],
      };
    case "website.status_overview":
      return {
        status: "AVAILABLE",
        value: school.websiteStatus === "PUBLISHED" ? 1 : 0,
        displayValue: school.websiteStatus,
        calculatedAt: nowIso,
        dateFilterApplied: false,
        definition: def.description,
        meta: {
          templateKey: "modern-premium",
          publicationStatus: school.websiteStatus,
          pagesCount: school.pagesCount,
          releasesCount: 4,
          primaryDomain: `${school.slug}.arclivo.test`,
          seoScore: 91,
        },
      };
    case "website.page_count":
      return {
        status: "AVAILABLE",
        value: school.pagesCount,
        displayValue: String(school.pagesCount),
        subtitle: "Demo configured pages",
        calculatedAt: nowIso,
        dateFilterApplied: false,
        definition: def.description,
      };
    case "subscription.plan_overview":
      return {
        status: "AVAILABLE",
        value: 24,
        displayValue: school.planName,
        subtitle: `${school.planStatus} · 24d left`,
        calculatedAt: nowIso,
        dateFilterApplied: false,
        definition: def.description,
        meta: {
          planKey: school.code,
          status: school.planStatus,
          billingCycle: "ANNUAL",
          renewsAt: "2027-01-01",
        },
      };
    case "subscription.storage_usage":
      return {
        status: "AVAILABLE",
        value: 34,
        displayValue: "148 MB",
        subtitle: "34% of demo quota",
        calculatedAt: nowIso,
        dateFilterApplied: false,
        definition: def.description,
        chartData: [
          { name: "WEBSITE", mb: 92 },
          { name: "GALLERY", mb: 44 },
          { name: "BRANDING", mb: 12 },
        ],
        meta: { percentUsed: 34 },
      };
    case "support.open_tickets":
      return {
        status: "AVAILABLE",
        value: 1,
        displayValue: "1",
        calculatedAt: nowIso,
        dateFilterApplied: false,
        definition: def.description,
        items: [
          {
            id: "t-demo",
            ticketNumber: "TKT-DEMO-01",
            subject: `Custom domain verification for ${school.name}`,
            status: "OPEN",
            lastActivityAt: nowIso,
          },
        ],
      };
    case "setup.school_checklist":
      return {
        status: "AVAILABLE",
        value: 86,
        displayValue: "6/7",
        subtitle: "86% demo setup verified",
        calculatedAt: nowIso,
        dateFilterApplied: false,
        definition: def.description,
        items: [
          { key: "profile", label: "School profile", done: true, href: "/dev/school-dashboard" },
          {
            key: "branding",
            label: "School logo branding",
            done: true,
            href: "/dev/school-dashboard",
          },
          { key: "branch", label: "Primary branch", done: true, href: "/dev/school-dashboard" },
          { key: "session", label: "Academic session", done: true, href: "/dev/school-dashboard" },
        ],
      };
    case "activity.recent_school_activity":
      return {
        status: "AVAILABLE",
        value: 2,
        displayValue: "2",
        calculatedAt: nowIso,
        dateFilterApplied: false,
        definition: def.description,
        items: [
          {
            id: "act-1",
            action: "website.published",
            entityType: "website_release",
            actorName: `${school.shortName} Owner`,
            createdAt: nowIso,
          },
          {
            id: "act-2",
            action: "admission.reviewed",
            entityType: "admission_application",
            actorName: "Admissions Desk",
            createdAt: nowIso,
          },
        ],
      };
    default:
      return {
        status: "AVAILABLE",
        value: 0,
        displayValue: "Demo",
        subtitle: "Interactive demo widget preview",
        calculatedAt: nowIso,
        dateFilterApplied: false,
        definition: def.description,
        items: [],
        chartData: [],
      };
  }
}

export function DevSchoolDashboardPlayground() {
  const [schoolId, setSchoolId] = useState(DEMO_SCHOOLS[0]!.id);
  const [roleKey, setRoleKey] = useState<DashboardPresetKey>("SCHOOL_OWNER");
  const [branchId, setBranchId] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState("sess-2026");
  const [viewport, setViewport] = useState<"desktop" | "tablet" | "mobile">("desktop");
  const [customPayload, setCustomPayload] = useState<DashboardPayload | null>(null);

  const school = DEMO_SCHOOLS.find((s) => s.id === schoolId) ?? DEMO_SCHOOLS[0]!;
  const roleSpec = DEMO_ROLE_PRESETS.find((r) => r.key === roleKey) ?? DEMO_ROLE_PRESETS[0]!;

  const { workspace, dashboard } = useMemo(() => {
    const perms = new Set(roleSpec.permissions);
    const enabledFeatures = new Set([
      "website-builder",
      "admissions",
      "custom-domains",
      "cms",
      "seo",
      // Including future feature flags proves PLANNED widgets never fabricate operational stats
      "student-management",
      "attendance",
      "examinations",
    ]);
    const resolvedBranchId =
      branchId && school.branches.some((b) => b.id === branchId)
        ? branchId
        : roleSpec.schoolWide
          ? null
          : (school.branches[0]?.id ?? null);

    const sessions = [
      {
        id: "sess-2026",
        code: "2026-27",
        name: "Academic Session 2026-27",
        startDate: "2026-04-01T00:00:00.000Z",
        endDate: "2027-03-31T00:00:00.000Z",
        status: "ACTIVE",
        isCurrent: true,
        isLocked: false,
        isArchived: false,
      },
      {
        id: "sess-2025",
        code: "2025-26",
        name: "Academic Session 2025-26",
        startDate: "2025-04-01T00:00:00.000Z",
        endDate: "2026-03-31T00:00:00.000Z",
        status: "COMPLETED",
        isCurrent: false,
        isLocked: true,
        isArchived: false,
      },
    ];
    const currentSession = sessions.find((s) => s.id === sessionId) ?? sessions[0]!;
    const currentBranch = resolvedBranchId
      ? (school.branches.find((b) => b.id === resolvedBranchId) ?? null)
      : null;

    const { sections } = resolveAuthorizedERPNavigation({
      schoolStatus: "ACTIVE",
      permissions: perms,
      enabledFeatures,
      roleKeys: new Set([roleSpec.key]),
      includeSubscriptionRestrictedHints: true,
    });

    const ws: ClientSchoolWorkspaceData = {
      status: "READY",
      context: {
        userId: "demo-user-01",
        schoolId: school.id,
        branchId: resolvedBranchId,
        branchScopeMode: resolvedBranchId ? "SINGLE_BRANCH" : "ALL_AUTHORIZED",
        authorizedBranchIds: school.branches.map((b) => b.id),
        academicSessionId: currentSession.id,
        membershipId: `demo-mem-${school.code}`,
        roleIds: [roleSpec.key],
        roleKeys: [roleSpec.key],
        roleNames: [roleSpec.label],
        permissions: [...perms],
        schoolWidePermissions: roleSpec.schoolWide ? [...perms] : [],
        enabledFeatures: [...enabledFeatures],
        timezone: "Asia/Kolkata",
        locale: "en",
        currency: "INR",
        schoolStatus: "ACTIVE",
        hasSchoolWideAccess: roleSpec.schoolWide,
        policyVersion: 1,
      },
      user: {
        id: "demo-user-01",
        fullName: "Demo Educator",
        email: `demo@${school.slug}.example.com`,
        initials: "DE",
        membershipType: "SCHOOL_OWNER",
        membershipStatus: "ACTIVE",
        twoFactorVerified: true,
        requiresTwoFactor: false,
      },
      branding: {
        schoolId: school.id,
        schoolName: school.name,
        shortName: school.shortName,
        schoolCode: school.code,
        schoolSlug: school.slug,
        schoolStatus: "ACTIVE",
        monogram: school.shortName.slice(0, 2).toUpperCase(),
        logoAssetId: null,
        logoUrl: null,
        tagline: school.name,
        boardAffiliation: school.board,
        mediumOfInstruction: "EN",
        websiteUrl: null,
      },
      currentBranch: currentBranch
        ? { ...currentBranch, stateProvince: null, countryCode: "IN", timezone: "Asia/Kolkata" }
        : null,
      authorizedBranches: school.branches.map((b) => ({
        ...b,
        stateProvince: null,
        countryCode: "IN",
        timezone: "Asia/Kolkata",
      })),
      canSwitchBranch: roleSpec.schoolWide || school.branches.length > 1,
      canViewAllBranches: roleSpec.schoolWide,
      currentSession,
      availableSessions: sessions,
      canViewHistoricalSessions: true,
      isHistoricalSessionViewing: !currentSession.isCurrent,
      isLockedSessionViewing: currentSession.isLocked,
      availableWorkspaces: DEMO_SCHOOLS.map((s) => ({
        schoolId: s.id,
        schoolName: s.name,
        schoolCode: s.code,
        schoolSlug: s.slug,
        schoolStatus: "ACTIVE",
        logoAssetId: null,
        membershipId: `demo-mem-${s.code}`,
        membershipType: "SCHOOL_OWNER",
        membershipStatus: "ACTIVE",
        roleNames: [roleSpec.label],
        isCurrent: s.id === school.id,
      })),
      navigationSections: sections,
      favoriteModuleKeys: ["workspace.overview"],
      recentPaths: ["/portal/dashboard"],
      sidebarCollapsed: false,
      unreadNotificationCount: 1,
      subscriptionSummary: {
        planName: school.planName,
        planKey: school.code,
        status: school.planStatus,
        renewsAt: "2027-01-01",
      },
      noAuthorizedBranch: false,
    };

    const { preset, widgets: layoutItems } = resolvePermittedDashboardLayout({
      presetKey: roleSpec.key,
      permissions: perms,
      enabledFeatures,
      branchScopeMode: ws.context.branchScopeMode,
      hasSchoolWideAccess: roleSpec.schoolWide,
    });

    const renderedWidgets: RenderedDashboardWidget[] = layoutItems
      .map((item) => {
        const def = dashboardWidgetRegistry.find((w) => w.key === item.widgetKey);
        if (!def) return null;
        return {
          widgetKey: def.key,
          title: def.title,
          description: def.description,
          category: def.category,
          kind: def.kind,
          implementationStatus: def.implementationStatus,
          supportsDateFilter: def.supportsDateFilter,
          supportedScope: def.supportedScope,
          size: item.size,
          supportedSizes: def.supportedSizes,
          order: item.order,
          visible: item.visible,
          metric: buildDemoMetric(school, def, resolvedBranchId),
        };
      })
      .filter((w): w is RenderedDashboardWidget => Boolean(w));

    const payload: DashboardPayload = {
      presetKey: preset.key,
      presetLabel: preset.label,
      isCustomized: false,
      dateRange: {
        preset: "this_month",
        label: "This month",
        timezone: "Asia/Kolkata",
        startIso: "2026-12-01T00:00:00.000Z",
        endIso: "2026-12-31T23:59:59.000Z",
        cacheKey: "this_month",
      },
      availablePresets: DEMO_ROLE_PRESETS.map((p) => ({
        key: p.key,
        label: p.label,
        description: p.label,
      })),
      widgets: renderedWidgets,
      availableCatalog: dashboardWidgetRegistry
        .filter((w) => w.implementationStatus === "AVAILABLE")
        .map((w) => ({
          key: w.key,
          title: w.title,
          description: w.description,
          category: w.category,
          implementationStatus: w.implementationStatus,
          defaultSize: w.defaultSize,
          supportedSizes: w.supportedSizes,
        })),
      quickActions: resolveAvailableQuickActions({
        schoolStatus: "ACTIVE",
        permissions: perms,
        enabledFeatures,
      }),
    };

    return { workspace: ws, dashboard: payload };
  }, [school, roleSpec, branchId, sessionId]);

  const widthClass =
    viewport === "mobile"
      ? "mx-auto max-w-[390px] border-x border-border shadow-sm"
      : viewport === "tablet"
        ? "mx-auto max-w-[768px] border-x border-border shadow-sm"
        : "w-full";

  return (
    <div className="bg-muted/30 min-h-screen">
      <div className="border-border bg-card sticky top-0 z-50 flex flex-wrap items-center justify-between gap-3 border-b px-4 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <Badge
            variant="outline"
            className="border-amber-500 bg-amber-500/10 font-semibold text-amber-700 dark:text-amber-300"
          >
            DEV PLAYGROUND · FICTIONAL DEMO DATA
          </Badge>
          <NativeSelect
            aria-label="Demo school selector"
            value={schoolId}
            onChange={(e) => {
              setSchoolId(e.currentTarget.value);
              setBranchId(null);
              setCustomPayload(null);
            }}
            className="h-7 w-48 text-xs"
          >
            {DEMO_SCHOOLS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </NativeSelect>
          <NativeSelect
            aria-label="Demo role preset selector"
            value={roleKey}
            onChange={(e) => {
              setRoleKey(e.currentTarget.value as DashboardPresetKey);
              setCustomPayload(null);
            }}
            className="h-7 w-48 text-xs"
          >
            {DEMO_ROLE_PRESETS.map((r) => (
              <option key={r.key} value={r.key}>
                Role: {r.label}
              </option>
            ))}
          </NativeSelect>
        </div>

        <div className="flex items-center gap-1.5">
          {(["desktop", "tablet", "mobile"] as const).map((vp) => (
            <Button
              key={vp}
              type="button"
              size="sm"
              variant={viewport === vp ? "default" : "outline"}
              className="h-7 px-2 text-xs capitalize"
              onClick={() => setViewport(vp)}
            >
              {vp}
            </Button>
          ))}
        </div>
      </div>

      <div className={widthClass}>
        <SchoolPortalLayout
          key={`${school.id}-${roleSpec.key}-${branchId ?? "all"}-${sessionId}`}
          workspace={workspace}
          demoMode
          demoCurrentPath="/portal/dashboard"
          demoViewport={viewport}
          onDemoSelectSchool={(nextSchoolId) => {
            setSchoolId(nextSchoolId);
            setBranchId(null);
            setCustomPayload(null);
          }}
          onDemoSelectBranch={(nextBranchId) => {
            setBranchId(nextBranchId);
            setCustomPayload(null);
          }}
          onDemoSelectSession={(nextSessionId) => {
            setSessionId(nextSessionId);
          }}
        >
          <SchoolDashboardWorkspace
            key={`ws-${school.id}-${roleSpec.key}-${branchId ?? "all"}-${sessionId}`}
            workspace={workspace}
            initialDashboard={customPayload ?? dashboard}
            demoMode
            onDemoDashboardChange={setCustomPayload}
          />
        </SchoolPortalLayout>
      </div>
    </div>
  );
}

import "server-only";
import { $Enums, getPrismaClient, type Prisma } from "@arclivo/database/client";
import { withPlatformTransaction } from "@arclivo/database/tenant";
import { authorizePlatformPermissionInTransaction } from "@arclivo/permissions/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import {
  assertSeparateSaasAndSchoolFinances,
  ANALYTICS_METRIC_REGISTRY,
  generateDeterministicSchoolInsights,
  type AnalyticsInsightCandidate,
} from "@arclivo/analytics";
import {
  assertDashboardOptimisticConcurrency,
  BI_VISUALIZATION_DESCRIPTORS,
  BI_WIDGET_CATALOG,
  createDashboardConcurrencyToken,
  filterDashboardWidgetsForViewer,
  getRoleDashboardPreset,
  ROLE_DASHBOARD_PRESETS,
  validateDashboardDraftPublish,
  type GridWidgetPlacement,
} from "@arclivo/dashboards";
import {
  AnalyticsServiceError,
  invalidateAnalyticsCaches,
  recordAnalyticsAudit,
  runAnalyticsTransaction,
  serializeAnalyticsBigInt,
  toPrismaVisualizationType,
} from "./analytics-auth";
import { getPlatformBillingAnalytics } from "@/server/platform/platform-billing.service";
import { runAnalyticsQuery } from "./query-runtime.service";

export async function listCustomDashboards() {
  return runAnalyticsTransaction(
    ["school.dashboards.view"],
    async (tx, scope) => {
      const dashboards = await tx.customDashboard.findMany({
        where: { schoolId: scope.schoolId, archivedAt: null },
        include: {
          versions: { orderBy: { versionNumber: "desc" }, take: 1 },
          shares: { where: { revokedAt: null } },
        },
        orderBy: [{ isDefaultForSchool: "desc" }, { updatedAt: "desc" }],
      });
      return serializeAnalyticsBigInt({
        dashboards,
        presets: ROLE_DASHBOARD_PRESETS,
        widgetCatalog: BI_WIDGET_CATALOG,
        visualizations: BI_VISUALIZATION_DESCRIPTORS,
      });
    },
    { allowSuspendedSchoolReadOnly: true },
  );
}

export async function createCustomDashboard(input: {
  name: string;
  description?: string;
  presetRoleKey?: string;
  widgetTypeKeys?: string[];
}) {
  return runAnalyticsTransaction(["school.dashboards.manage"], async (tx, scope) => {
    const preset = input.presetRoleKey ? getRoleDashboardPreset(input.presetRoleKey) : undefined;
    const requestedWidgets =
      input.widgetTypeKeys && input.widgetTypeKeys.length > 0
        ? input.widgetTypeKeys
        : preset
          ? [...preset.widgetTypeKeys]
          : ["kpi.active_students", "kpi.student_attendance", "chart.attendance_trend"];

    const code = `${(input.name || "dash").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 48)}-${Date.now().toString(36)}`;
    const dashboard = await tx.customDashboard.create({
      data: {
        schoolId: scope.schoolId,
        code,
        name: input.name,
        description: input.description ?? preset?.description ?? null,
        presetRoleKey: preset?.roleKey ?? null,
        ownerUserId: scope.actorId,
        latestVersionNumber: 1,
      },
    });

    const version = await tx.dashboardVersion.create({
      data: {
        schoolId: scope.schoolId,
        dashboardId: dashboard.id,
        versionNumber: 1,
        isPublished: true,
        publishedAt: new Date(),
        createdByUserId: scope.actorId,
      },
    });

    let cursorX = 0;
    let cursorY = 0;
    let sortOrder = 0;
    for (const wKey of requestedWidgets) {
      const meta = BI_WIDGET_CATALOG.find((c) => c.widgetTypeKey === wKey);
      if (!meta) continue;
      if (cursorX + meta.defaultGrid.w > 12) {
        cursorX = 0;
        cursorY += 3;
      }
      const createdWidget = await tx.dashboardWidget.create({
        data: {
          schoolId: scope.schoolId,
          dashboardVersionId: version.id,
          widgetKey: meta.widgetTypeKey,
          title: meta.title,
          widgetKind: meta.metricKey ? "KPI" : "CHART",
          datasetKey: meta.datasetKey,
          metricKey: meta.metricKey ?? null,
          visualizationType: toPrismaVisualizationType(meta.defaultVisualization),
          requiredPermission: meta.requiredPermissions[0] ?? "school.dashboards.view",
        },
      });
      await tx.dashboardWidgetLayout.create({
        data: {
          schoolId: scope.schoolId,
          widgetId: createdWidget.id,
          breakpoint: "DESKTOP",
          colX: cursorX,
          rowY: cursorY,
          colSpan: meta.defaultGrid.w,
          rowSpan: meta.defaultGrid.h,
          sortOrder: sortOrder++,
        },
      });
      cursorX += meta.defaultGrid.w;
    }

    await tx.customDashboard.update({
      where: { id: dashboard.id },
      data: { publishedVersionId: version.id },
    });

    await recordAnalyticsAudit(tx, scope, {
      action: "DASHBOARD_CREATED",
      entityType: "CustomDashboard",
      entityId: dashboard.id,
      metadata: { presetRoleKey: preset?.roleKey ?? "CUSTOM", widgetCount: sortOrder },
    });

    await invalidateAnalyticsCaches(scope.schoolId);
    return { dashboardId: dashboard.id, versionId: version.id };
  });
}

export async function getCustomDashboard(dashboardId: string) {
  return runAnalyticsTransaction(
    ["school.dashboards.view"],
    async (tx, scope) => {
      const dashboard = await tx.customDashboard.findFirst({
        where: { id: dashboardId, schoolId: scope.schoolId, archivedAt: null },
        include: {
          versions: {
            orderBy: { versionNumber: "desc" },
            include: {
              widgets: {
                include: { layouts: true },
              },
            },
          },
          shares: { where: { revokedAt: null } },
        },
      });
      if (!dashboard) {
        throw new AnalyticsServiceError("Dashboard not found.", 404, "DASHBOARD_NOT_FOUND");
      }

      const activeVersion =
        dashboard.versions.find((v) => v.id === dashboard.publishedVersionId) ?? dashboard.versions[0];
      const widgetList = activeVersion?.widgets ?? [];
      const evals = filterDashboardWidgetsForViewer({
        widgetTypeKeys: widgetList.map((w) => w.widgetKey),
        viewerPermissions: scope.permissions,
      });

      const permittedSet = new Set(evals.filter((e) => e.visible).map((e) => e.widgetTypeKey));
      const widgets = widgetList.map((w) => {
        const isPermitted =
          permittedSet.has(w.widgetKey) &&
          (!w.requiredPermission || scope.permissions.has(w.requiredPermission));
        return {
          ...w,
          visibleToViewer: isPermitted,
          hiddenReason: isPermitted ? null : "PERMISSION_DENIED",
        };
      });

      const concurrencyToken = activeVersion
        ? createDashboardConcurrencyToken(activeVersion.versionNumber, dashboard.updatedAt.toISOString())
        : createDashboardConcurrencyToken(1, dashboard.createdAt.toISOString());

      return serializeAnalyticsBigInt({
        dashboard,
        activeVersionId: activeVersion?.id ?? null,
        concurrencyToken,
        widgets: widgets.filter((w) => w.visibleToViewer),
        hiddenWidgetsCount: widgets.filter((w) => !w.visibleToViewer).length,
      });
    },
    { allowSuspendedSchoolReadOnly: true },
  );
}

export async function updateCustomDashboardLayout(
  dashboardId: string,
  input: {
    name?: string;
    expectedConcurrencyToken?: string;
    placements: GridWidgetPlacement[];
  },
) {
  validateDashboardDraftPublish(input.placements);
  return runAnalyticsTransaction(["school.dashboards.manage"], async (tx, scope) => {
    const dashboard = await tx.customDashboard.findFirst({
      where: { id: dashboardId, schoolId: scope.schoolId, archivedAt: null },
      include: { versions: { orderBy: { versionNumber: "desc" }, take: 1, include: { widgets: true } } },
    });
    if (!dashboard) {
      throw new AnalyticsServiceError("Dashboard not found.", 404, "DASHBOARD_NOT_FOUND");
    }

    const latestVersion = dashboard.versions[0];
    if (!latestVersion) {
      throw new AnalyticsServiceError("Dashboard version missing.", 404, "VERSION_MISSING");
    }

    const currentToken = createDashboardConcurrencyToken(
      latestVersion.versionNumber,
      dashboard.updatedAt.toISOString(),
    );
    try {
      assertDashboardOptimisticConcurrency(input.expectedConcurrencyToken, currentToken);
    } catch (err) {
      throw new AnalyticsServiceError((err as Error).message, 409, "CONCURRENCY_CONFLICT");
    }

    if (input.name) {
      await tx.customDashboard.update({
        where: { id: dashboard.id },
        data: { name: input.name },
      });
    }

    for (const p of input.placements) {
      const matchedWidget = latestVersion.widgets.find((w) => w.id === p.widgetId || w.widgetKey === p.widgetId);
      if (!matchedWidget) continue;
      await tx.dashboardWidgetLayout.upsert({
        where: {
          schoolId_widgetId_breakpoint: {
            schoolId: scope.schoolId,
            widgetId: matchedWidget.id,
            breakpoint: p.breakpoint,
          },
        },
        update: { colX: p.x, rowY: p.y, colSpan: p.w, rowSpan: p.h },
        create: {
          schoolId: scope.schoolId,
          widgetId: matchedWidget.id,
          breakpoint: p.breakpoint,
          colX: p.x,
          rowY: p.y,
          colSpan: p.w,
          rowSpan: p.h,
        },
      });
    }

    await tx.dashboardVersion.update({
      where: { id: latestVersion.id },
      data: { concurrencyToken: { increment: 1 } },
    });

    await recordAnalyticsAudit(tx, scope, {
      action: "DASHBOARD_LAYOUT_UPDATED",
      entityType: "CustomDashboard",
      entityId: dashboard.id,
    });
    await invalidateAnalyticsCaches(scope.schoolId);
    return { updated: true };
  });
}

export async function publishCustomDashboard(dashboardId: string) {
  return runAnalyticsTransaction(["school.dashboards.manage"], async (tx, scope) => {
    const dashboard = await tx.customDashboard.findFirst({
      where: { id: dashboardId, schoolId: scope.schoolId, archivedAt: null },
      include: { versions: { orderBy: { versionNumber: "desc" }, take: 1 } },
    });
    if (!dashboard || !dashboard.versions[0]) {
      throw new AnalyticsServiceError("Dashboard not found.", 404, "DASHBOARD_NOT_FOUND");
    }

    const latest = dashboard.versions[0];
    await tx.dashboardVersion.update({
      where: { id: latest.id },
      data: { isPublished: true, publishedAt: new Date() },
    });
    await tx.customDashboard.update({
      where: { id: dashboard.id },
      data: { publishedVersionId: latest.id },
    });

    await recordAnalyticsAudit(tx, scope, {
      action: "DASHBOARD_PUBLISHED",
      entityType: "CustomDashboard",
      entityId: dashboard.id,
    });
    await invalidateAnalyticsCaches(scope.schoolId);
    return { publishedVersionId: latest.id };
  });
}

export async function shareCustomDashboard(
  dashboardId: string,
  input: {
    shareScope: $Enums.DashboardShareScope;
    targetId?: string | null;
    canEdit?: boolean;
  },
) {
  return runAnalyticsTransaction(["school.dashboards.share"], async (tx, scope) => {
    const dashboard = await tx.customDashboard.findFirst({
      where: { id: dashboardId, schoolId: scope.schoolId, archivedAt: null },
    });
    if (!dashboard) {
      throw new AnalyticsServiceError("Dashboard not found.", 404, "DASHBOARD_NOT_FOUND");
    }

    const share = await tx.dashboardShare.create({
      data: {
        schoolId: scope.schoolId,
        dashboardId: dashboard.id,
        shareScope: input.shareScope,
        targetId: input.targetId ?? null,
        canEdit: Boolean(input.canEdit),
        sharedById: scope.actorId,
      },
    });
    await recordAnalyticsAudit(tx, scope, {
      action: "DASHBOARD_SHARED",
      entityType: "DashboardShare",
      entityId: share.id,
      metadata: { shareScope: input.shareScope, targetId: input.targetId ?? "ALL" },
    });
    return share;
  });
}

export async function listKpiTargets() {
  return runAnalyticsTransaction(
    ["school.analytics.view"],
    async (tx, scope) => {
      const targets = await tx.kPITarget.findMany({
        where: { schoolId: scope.schoolId, isActive: true },
        include: { thresholds: true },
        orderBy: { createdAt: "desc" },
      });
      return serializeAnalyticsBigInt({
        targets,
        availableMetrics: ANALYTICS_METRIC_REGISTRY,
      });
    },
    { allowSuspendedSchoolReadOnly: true },
  );
}

export async function createKpiTarget(input: {
  metricKey: string;
  name: string;
  targetValue: number;
  measurementPeriod?: string;
  responsibleRole?: string;
  warningBelowValue?: number;
}) {
  return runAnalyticsTransaction(["school.analytics.manage"], async (tx, scope) => {
    const created = await tx.kPITarget.create({
      data: {
        schoolId: scope.schoolId,
        branchId: scope.branchScopeMode === "SINGLE_BRANCH" ? scope.activeBranchId : null,
        metricKey: input.metricKey,
        name: input.name,
        targetDecimal: input.targetValue,
        measurementPeriod: input.measurementPeriod ?? "MONTHLY",
        responsibleRole: input.responsibleRole ?? null,
        effectiveFrom: new Date(),
        createdByUserId: scope.actorId,
      },
    });
    if (input.warningBelowValue !== undefined) {
      await tx.kPIThreshold.create({
        data: {
          schoolId: scope.schoolId,
          kpiTargetId: created.id,
          severity: "WARNING",
          comparisonOp: "LT",
          thresholdDecimal: input.warningBelowValue,
        },
      });
    }
    await recordAnalyticsAudit(tx, scope, {
      action: "KPI_TARGET_CREATED",
      entityType: "KPITarget",
      entityId: created.id,
      metadata: { metricKey: input.metricKey, targetValue: input.targetValue },
    });
    return serializeAnalyticsBigInt(created);
  });
}

export async function listSchoolInsights(autoScanIfEmpty = true) {
  return runAnalyticsTransaction(
    ["school.analytics.view"],
    async (tx, scope) => {
      let insights = await tx.analyticsInsight.findMany({
        where: { schoolId: scope.schoolId },
        include: { acks: { orderBy: { createdAt: "desc" }, take: 3 } },
        orderBy: [{ status: "asc" }, { detectedAt: "desc" }],
        take: 100,
      });

      if (insights.length === 0 && autoScanIfEmpty) {
        const period = new Date().toISOString().slice(0, 7);
        const [hostelRes, attRes] = await Promise.allSettled([
          runAnalyticsQuery({ dataset: "hostel_occupancy", dimensions: ["branch"], measures: ["total_beds", "occupied_beds"], limit: 50 }),
          runAnalyticsQuery({ dataset: "student_attendance", dimensions: ["branch"], measures: ["eligible_students", "present_equivalent", "attendance_percentage"], limit: 50 }),
        ]);

        let hostelPct: number | null = null;
        if (hostelRes.status === "fulfilled" && hostelRes.value.rows.length > 0) {
          const totalBeds = hostelRes.value.rows.reduce((a, r) => a + Number(r.total_beds ?? 0), 0);
          const occBeds = hostelRes.value.rows.reduce((a, r) => a + Number(r.occupied_beds ?? 0), 0);
          hostelPct = totalBeds > 0 ? Math.round((occBeds / totalBeds) * 10000) / 100 : null;
        }

        const attPct =
          attRes.status === "fulfilled" && attRes.value.rows.length > 0
            ? Number(attRes.value.rows[0]?.attendance_percentage ?? 100)
            : 100;

        const candidates: AnalyticsInsightCandidate[] = generateDeterministicSchoolInsights({
          schoolId: scope.schoolId,
          reportingPeriod: period,
          attendanceCompletionPercent: attPct,
          hostelOccupancyPercent: hostelPct,
        });

        for (const c of candidates) {
          await tx.analyticsInsight.upsert({
            where: { schoolId_dedupeKey: { schoolId: scope.schoolId, dedupeKey: c.dedupeKey } },
            update: {
              measuredValueText: c.measuredValueText,
              explanation: c.explanation,
            },
            create: {
              schoolId: scope.schoolId,
              branchId: scope.branchScopeMode === "SINGLE_BRANCH" ? scope.activeBranchId : null,
              dedupeKey: c.dedupeKey,
              sourceMetricKey: c.sourceMetricKey,
              reportingPeriod: c.reportingPeriod,
              measuredValueText: c.measuredValueText,
              thresholdText: c.thresholdText,
              severity: c.severity,
              title: c.title,
              explanation: c.explanation,
              suggestedAction: c.suggestedAction,
              freshnessMode: $Enums.AnalyticsFreshnessMode.LIVE_QUERY,
            },
          });
        }

        insights = await tx.analyticsInsight.findMany({
          where: { schoolId: scope.schoolId },
          include: { acks: { orderBy: { createdAt: "desc" }, take: 3 } },
          orderBy: [{ status: "asc" }, { detectedAt: "desc" }],
          take: 100,
        });
      }

      return serializeAnalyticsBigInt({ insights });
    },
    { allowSuspendedSchoolReadOnly: true },
  );
}

export async function acknowledgeSchoolInsight(
  insightId: string,
  input: {
    nextState: $Enums.AnalyticsInsightStatus;
    note?: string;
  },
) {
  return runAnalyticsTransaction(["school.analytics.view"], async (tx, scope) => {
    const existing = await tx.analyticsInsight.findFirst({
      where: { id: insightId, schoolId: scope.schoolId },
    });
    if (!existing) {
      throw new AnalyticsServiceError("Analytics insight not found.", 404, "INSIGHT_NOT_FOUND");
    }

    const updated = await tx.analyticsInsight.update({
      where: { id: existing.id },
      data: {
        status: input.nextState,
        resolvedAt: input.nextState === "RESOLVED" ? new Date() : existing.resolvedAt,
      },
    });
    await tx.insightAcknowledgement.create({
      data: {
        schoolId: scope.schoolId,
        insightId: existing.id,
        actorId: scope.actorId,
        nextState: input.nextState,
        note: input.note ?? null,
      },
    });
    await recordAnalyticsAudit(tx, scope, {
      action: "INSIGHT_STATE_CHANGED",
      entityType: "AnalyticsInsight",
      entityId: existing.id,
      metadata: { nextState: input.nextState },
    });
    return updated;
  });
}

export async function getPlatformSaasAnalyticsOverview() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) {
    throw new AnalyticsServiceError("Verified platform session is required.", 401, "UNAUTHENTICATED");
  }
  if (!actor.platformMembershipId) {
    throw new AnalyticsServiceError("Active platform membership is required.", 403, "FORBIDDEN");
  }

  assertSeparateSaasAndSchoolFinances({
    scope: "PLATFORM_SAAS",
    sourceTable: "school_subscriptions,billing_invoices,billing_payments",
  });

  const { biUsageAgg, subscriptionBreakdown, canViewBilling } = await withPlatformTransaction(
    getPrismaClient(),
    { userId: actor.userId, platformMembershipId: actor.platformMembershipId },
    async (tx) => {
      const [analyticsDecision, billingDecision] = await Promise.all([
        authorizePlatformPermissionInTransaction(tx, {
          actor,
          permission: "platform.analytics.view",
        }),
        authorizePlatformPermissionInTransaction(tx, {
          actor,
          permission: "platform.billing.invoices.view",
        }),
      ]);

      const analyticsAllowed = analyticsDecision.allowed && analyticsDecision.scope === "PLATFORM";
      const billingAllowed = billingDecision.allowed && billingDecision.scope === "PLATFORM";
      if (!analyticsAllowed && !billingAllowed) {
        throw new AnalyticsServiceError(
          "Platform analytics or billing visibility permission is required.",
          403,
          "FORBIDDEN",
        );
      }

      const [usageAgg, subscriptions] = await Promise.all([
        tx.analyticsUsageRecord.aggregate({
          _sum: {
            queriesExecuted: true,
            reportsExported: true,
            scheduledRuns: true,
            activeDashboards: true,
            exportBytesTotal: true,
          },
          _count: { schoolId: true },
        }),
        tx.schoolSubscription.groupBy({
          by: ["status"],
          _count: { id: true },
        }),
      ]);

      return {
        biUsageAgg: usageAgg,
        subscriptionBreakdown: subscriptions,
        canViewBilling: billingAllowed,
      };
    },
  );

  const billingAnalytics = canViewBilling ? await getPlatformBillingAnalytics(actor) : undefined;

  return serializeAnalyticsBigInt({
    scope: "PLATFORM_SAAS_ONLY",
    schoolFinanceFirewallVerified: true,
    saasBilling: billingAnalytics,
    subscriptionLifecycleCounts: subscriptionBreakdown,
    analyticsPlatformUsage: {
      activeSchoolsUsingBi: biUsageAgg._count.schoolId,
      totalQueriesExecuted: biUsageAgg._sum.queriesExecuted ?? 0,
      totalReportsExported: biUsageAgg._sum.reportsExported ?? 0,
      totalScheduledRuns: biUsageAgg._sum.scheduledRuns ?? 0,
      totalExportBytes: (biUsageAgg._sum.exportBytesTotal ?? 0n).toString(),
    },
  });
}

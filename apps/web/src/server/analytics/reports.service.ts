import "server-only";
import { writeSchoolFiles } from "@/server/school/storage-quota";
import crypto from "node:crypto";
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { $Enums, type Prisma } from "@arclivo/database/client";
import {
  createReportPrivateStorageKey,
  getStorageRoot,
  resolveReportPrivateStoragePath,
  resolveSafeStoragePath,
} from "@arclivo/storage";
import {
  getAnalyticsDatasetDefinition,
  validateAndPlanAnalyticsQuery,
  type AnalyticsQuerySpec,
} from "@arclivo/analytics";
import {
  BUILT_IN_REPORT_TEMPLATES,
  buildPivotTable,
  buildScheduledReportIdempotencyKey,
  computeNextReportScheduleRunUtc,
  generateBrandedReportPdfBuffer,
  generateCsvExportBuffer,
  generateExcelExportBuffer,
  getBuiltInReportTemplate,
  listBuiltInReportTemplates,
  reportScheduleConfigSchema,
  validateSavedReportDefinition,
  type ReportTemplateCategory,
} from "@arclivo/reporting";
import {
  AnalyticsServiceError,
  invalidateAnalyticsCaches,
  recordAnalyticsAudit,
  runAnalyticsTransaction,
  serializeAnalyticsBigInt,
  toPrismaVisualizationType,
} from "./analytics-auth";
import { runAnalyticsQuery } from "./query-runtime.service";

export async function listReportTemplatesCatalog(category?: ReportTemplateCategory) {
  return runAnalyticsTransaction(
    ["school.reports.view"],
    async (tx, scope) => {
      const builtIn = listBuiltInReportTemplates(scope.permissions, category);
      const custom = await tx.reportTemplate.findMany({
        where: { schoolId: scope.schoolId, isBuiltIn: false },
        include: { versions: { orderBy: { versionNumber: "desc" }, take: 1 } },
        orderBy: { createdAt: "desc" },
      });
      return serializeAnalyticsBigInt({
        builtIn,
        totalCatalogCount: BUILT_IN_REPORT_TEMPLATES.length,
        customTemplates: custom,
      });
    },
    { allowSuspendedSchoolReadOnly: true },
  );
}

export async function listSavedReports() {
  return runAnalyticsTransaction(
    ["school.reports.view"],
    async (tx, scope) => {
      const reports = await tx.savedReport.findMany({
        where: { schoolId: scope.schoolId, archivedAt: null },
        include: {
          versions: { orderBy: { versionNumber: "desc" }, take: 1 },
          shares: { where: { revokedAt: null } },
        },
        orderBy: [{ isFavorite: "desc" }, { updatedAt: "desc" }],
      });
      return serializeAnalyticsBigInt({ reports });
    },
    { allowSuspendedSchoolReadOnly: true },
  );
}

export async function createSavedReport(input: {
  name: string;
  description?: string;
  datasetKey?: string;
  templateCode?: string;
  visualizationType?: string;
  querySpec?: Record<string, unknown>;
  calculatedFields?: Array<{ key: string; label: string; expression: Record<string, unknown> }>;
  pivotConfig?: {
    rowDimension: string;
    columnDimension: string;
    valueMeasure: string;
    numeratorField?: string;
    denominatorField?: string;
  };
}) {
  return runAnalyticsTransaction(["school.reports.create"], async (tx, scope) => {
    const tpl = input.templateCode ? getBuiltInReportTemplate(input.templateCode) : undefined;
    const datasetKey = tpl?.datasetKey ?? input.datasetKey;
    if (!datasetKey) {
      throw new AnalyticsServiceError(
        "Dataset key or valid templateCode is required.",
        400,
        "MISSING_DATASET",
      );
    }

    const querySpec = (tpl?.querySpec ??
      input.querySpec ?? { dataset: datasetKey, dimensions: [], measures: [] }) as Record<
      string,
      unknown
    >;
    const viz = tpl?.visualizationType ?? input.visualizationType ?? "DATA_TABLE";

    let validated;
    try {
      validated = validateSavedReportDefinition(
        {
          title: input.name,
          description: input.description ?? tpl?.description,
          datasetKey,
          visualizationType: viz,
          querySpec,
          pivotConfig: input.pivotConfig,
          calculatedFields: input.calculatedFields ?? [],
        },
        scope.permissions,
      );
    } catch (err) {
      throw new AnalyticsServiceError((err as Error).message, 403, "REPORT_VALIDATION_DENIED");
    }

    const code = `${(input.name || "rpt")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .slice(0, 48)}-${Date.now().toString(36)}`;
    const report = await tx.savedReport.create({
      data: {
        schoolId: scope.schoolId,
        code,
        name: input.name,
        description: input.description ?? tpl?.description ?? null,
        datasetKey,
        category: tpl?.category ?? "CUSTOM",
        ownerUserId: scope.actorId,
        latestVersionNumber: 1,
      },
    });

    const version = await tx.savedReportVersion.create({
      data: {
        schoolId: scope.schoolId,
        reportId: report.id,
        versionNumber: 1,
        querySpecJson: validated.queryPlan.spec as unknown as Prisma.InputJsonValue,
        calculatedJson: (input.calculatedFields ?? []) as unknown as Prisma.InputJsonValue,
        pivotConfigJson: input.pivotConfig
          ? (input.pivotConfig as unknown as Prisma.InputJsonValue)
          : undefined,
        chartType: toPrismaVisualizationType(viz),
        isPublished: true,
        definitionSha256: validated.definitionHash.padEnd(64, "0").slice(0, 64),
        createdByUserId: scope.actorId,
        publishedAt: new Date(),
      },
    });

    await tx.savedReport.update({
      where: { id: report.id },
      data: { publishedVersionId: version.id },
    });

    await recordAnalyticsAudit(tx, scope, {
      action: "REPORT_CREATED",
      entityType: "SavedReport",
      entityId: report.id,
      reportVersion: 1,
      metadata: { datasetKey, templateCode: input.templateCode ?? "NONE" },
    });
    await invalidateAnalyticsCaches(scope.schoolId);

    return serializeAnalyticsBigInt({ report, version });
  });
}

export async function getSavedReport(reportId: string) {
  return runAnalyticsTransaction(
    ["school.reports.view"],
    async (tx, scope) => {
      const report = await tx.savedReport.findFirst({
        where: { id: reportId, schoolId: scope.schoolId, archivedAt: null },
        include: {
          versions: { orderBy: { versionNumber: "desc" }, take: 5 },
          shares: { where: { revokedAt: null } },
          schedules: { where: { isActive: true } },
          executions: { orderBy: { executedAt: "desc" }, take: 10 },
        },
      });
      if (!report) {
        throw new AnalyticsServiceError("Saved report not found.", 404, "REPORT_NOT_FOUND");
      }
      return serializeAnalyticsBigInt({ report });
    },
    { allowSuspendedSchoolReadOnly: true },
  );
}

export async function updateSavedReport(
  reportId: string,
  input: {
    name?: string;
    description?: string;
    visualizationType?: string;
    querySpec?: Record<string, unknown>;
    calculatedFields?: Array<{ key: string; label: string; expression: Record<string, unknown> }>;
    pivotConfig?: Record<string, unknown> | null;
  },
) {
  return runAnalyticsTransaction(["school.reports.edit"], async (tx, scope) => {
    const existing = await tx.savedReport.findFirst({
      where: { id: reportId, schoolId: scope.schoolId, archivedAt: null },
      include: { versions: { orderBy: { versionNumber: "desc" }, take: 1 } },
    });
    if (!existing || !existing.versions[0]) {
      throw new AnalyticsServiceError("Saved report not found.", 404, "REPORT_NOT_FOUND");
    }

    const prev = existing.versions[0];
    const nextVersionNumber = existing.latestVersionNumber + 1;
    const specToValidate = (input.querySpec ?? prev.querySpecJson) as Record<string, unknown>;

    const plan = validateAndPlanAnalyticsQuery(
      { ...specToValidate, dataset: existing.datasetKey } as AnalyticsQuerySpec,
      scope.permissions,
    );

    const newVersion = await tx.savedReportVersion.create({
      data: {
        schoolId: scope.schoolId,
        reportId: existing.id,
        versionNumber: nextVersionNumber,
        querySpecJson: plan.spec as unknown as Prisma.InputJsonValue,
        calculatedJson: (input.calculatedFields ??
          (prev.calculatedJson as unknown[])) as Prisma.InputJsonValue,
        pivotConfigJson:
          input.pivotConfig !== undefined
            ? (input.pivotConfig as Prisma.InputJsonValue)
            : (prev.pivotConfigJson as Prisma.InputJsonValue),
        chartType: input.visualizationType
          ? toPrismaVisualizationType(input.visualizationType)
          : prev.chartType,
        isPublished: true,
        createdByUserId: scope.actorId,
        publishedAt: new Date(),
      },
    });

    await tx.savedReport.update({
      where: { id: existing.id },
      data: {
        name: input.name ?? existing.name,
        description: input.description ?? existing.description,
        latestVersionNumber: nextVersionNumber,
        publishedVersionId: newVersion.id,
      },
    });

    await recordAnalyticsAudit(tx, scope, {
      action: "REPORT_VERSION_PUBLISHED",
      entityType: "SavedReport",
      entityId: existing.id,
      reportVersion: nextVersionNumber,
    });
    await invalidateAnalyticsCaches(scope.schoolId);

    return serializeAnalyticsBigInt({ reportId: existing.id, version: newVersion });
  });
}

export async function executeSavedReport(
  reportId: string,
  overrideFilters?: AnalyticsQuerySpec["filters"],
) {
  const startedAt = Date.now();
  return runAnalyticsTransaction(
    ["school.reports.view"],
    async (tx, scope) => {
      const report = await tx.savedReport.findFirst({
        where: { id: reportId, schoolId: scope.schoolId, archivedAt: null },
        include: { versions: { orderBy: { versionNumber: "desc" }, take: 1 } },
      });
      if (!report || !report.versions[0]) {
        throw new AnalyticsServiceError("Saved report not found.", 404, "REPORT_NOT_FOUND");
      }

      const ver = report.versions[0];
      const baseSpec = ver.querySpecJson as unknown as AnalyticsQuerySpec;
      const mergedSpec: AnalyticsQuerySpec = {
        ...baseSpec,
        filters: overrideFilters ?? baseSpec.filters ?? [],
      };
      const calculatedFields = Array.isArray(ver.calculatedJson)
        ? (ver.calculatedJson as Array<{ key: string; expression: Record<string, unknown> }>)
        : [];

      const queryResult = await runAnalyticsQuery(mergedSpec, { calculatedFields });

      let pivot = null;
      if (ver.pivotConfigJson && typeof ver.pivotConfigJson === "object") {
        const pCfg = ver.pivotConfigJson as {
          rowDimension?: string;
          columnDimension?: string;
          valueMeasure?: string;
          numeratorField?: string;
          denominatorField?: string;
        };
        if (pCfg.rowDimension && pCfg.columnDimension && pCfg.valueMeasure) {
          pivot = buildPivotTable({
            rows: queryResult.rows,
            rowDimension: pCfg.rowDimension,
            columnDimension: pCfg.columnDimension,
            valueMeasure: pCfg.valueMeasure,
            aggregation: pCfg.numeratorField && pCfg.denominatorField ? "WEIGHTED_PERCENT" : "SUM",
            numeratorField: pCfg.numeratorField,
            denominatorField: pCfg.denominatorField,
          });
        }
      }

      const durationMs = Date.now() - startedAt;
      const execution = await tx.reportExecution.create({
        data: {
          schoolId: scope.schoolId,
          branchId: scope.branchScopeMode === "SINGLE_BRANCH" ? scope.activeBranchId : null,
          reportId: report.id,
          reportVersionId: ver.id,
          actorUserId: scope.actorId,
          status: $Enums.ReportExecutionStatus.COMPLETED,
          parametersJson: mergedSpec as unknown as Prisma.InputJsonValue,
          freshnessMode: $Enums.AnalyticsFreshnessMode[queryResult.freshnessMode],
          rowCount: queryResult.rowCount,
          durationMs,
        },
      });

      return serializeAnalyticsBigInt({
        report,
        version: ver,
        execution,
        queryResult,
        pivot,
      });
    },
    { allowSuspendedSchoolReadOnly: true },
  );
}

export async function exportSavedReport(reportId: string, format: $Enums.ReportExportFormat) {
  return runAnalyticsTransaction(["school.reports.export"], async (tx, scope) => {
    const execResult = await executeSavedReport(reportId);
    const { report, version, execution, queryResult } = execResult;

    const headers = [...queryResult.dimensions, ...queryResult.measures];
    const rows = queryResult.rows.map((r) => headers.map((h) => r[h]));

    const payload = {
      schoolName: scope.schoolName,
      reportTitle: report.name,
      generatedByName: scope.actorName,
      freshnessLabel: queryResult.freshnessMode,
      appliedFiltersSummary: queryResult.dateWindowLabel,
      headers,
      rows,
    };

    const buffer =
      format === "CSV"
        ? generateCsvExportBuffer(payload)
        : format === "XLSX"
          ? generateExcelExportBuffer(payload)
          : await generateBrandedReportPdfBuffer(payload);

    const bucket = format === "CSV" ? "csv" : format === "XLSX" ? "xlsx" : "pdf";
    const mimeType =
      format === "CSV"
        ? "text/csv; charset=utf-8"
        : format === "XLSX"
          ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          : "application/pdf";
    const ext = format.toLowerCase();
    const safeSlug =
      report.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .slice(0, 60) || "report";
    const fileName = `${safeSlug}-${new Date().toISOString().slice(0, 10)}.${ext}`;

    const { storageKey, fileId } = createReportPrivateStorageKey(scope.schoolId, bucket);
    const diskPath = resolveReportPrivateStoragePath(
      getStorageRoot(),
      scope.schoolId,
      bucket,
      fileId,
    );
    await mkdir(path.dirname(diskPath), { recursive: true });
    await writeSchoolFiles(tx, scope.schoolId, [{ path: diskPath, bytes: buffer }], AnalyticsServiceError);

    const checksumSha256 = crypto.createHash("sha256").update(buffer).digest("hex");
    await tx.fileAsset.create({
      data: {
        id: fileId,
        schoolId: scope.schoolId,
        originalFilename: fileName,
        storageKey,
        mimeType,
        sizeBytes: BigInt(buffer.byteLength),
        checksumSha256,
        visibility: "PRIVATE",
        category: "REPORTS",
        lifecycleStatus: "ACTIVE",
      },
    });

    const exp = await tx.reportExport.create({
      data: {
        schoolId: scope.schoolId,
        reportId: report.id,
        reportVersionId: version.id,
        executionId: execution.id,
        format,
        status: $Enums.ReportExportStatus.COMPLETED,
        storageKey,
        fileName,
        mimeType,
        byteSize: buffer.byteLength,
        rowCount: queryResult.rowCount,
        requestedByUserId: scope.actorId,
        expiresAt: new Date(Date.now() + 30 * 86_400_000),
        completedAt: new Date(),
      },
    });

    const billingPeriod = new Date().toISOString().slice(0, 7);
    await tx.analyticsUsageRecord.upsert({
      where: { schoolId_billingPeriod: { schoolId: scope.schoolId, billingPeriod } },
      update: {
        reportsExported: { increment: 1 },
        exportBytesTotal: { increment: BigInt(buffer.byteLength) },
      },
      create: {
        schoolId: scope.schoolId,
        billingPeriod,
        reportsExported: 1,
        exportBytesTotal: BigInt(buffer.byteLength),
      },
    });

    await recordAnalyticsAudit(tx, scope, {
      action: "REPORT_EXPORTED",
      entityType: "ReportExport",
      entityId: exp.id,
      reportVersion: version.versionNumber,
      metadata: { format, rowCount: queryResult.rowCount, byteSize: buffer.byteLength },
    });

    return serializeAnalyticsBigInt({ exportRecord: exp });
  });
}

export async function downloadReportExport(exportId: string) {
  return runAnalyticsTransaction(
    ["school.reports.export", "school.reports.view"],
    async (tx, scope) => {
      const record = await tx.reportExport.findFirst({
        where: { id: exportId, schoolId: scope.schoolId },
        include: { report: { select: { datasetKey: true } } },
      });
      if (!record || !record.storageKey) {
        throw new AnalyticsServiceError("Report export file not found.", 404, "EXPORT_NOT_FOUND");
      }
      if (record.expiresAt && record.expiresAt <= new Date()) {
        throw new AnalyticsServiceError(
          "This export has expired under school retention policy.",
          410,
          "EXPORT_EXPIRED",
        );
      }

      // Revalidate actor still holds dataset permission at download time
      const dsDef = getAnalyticsDatasetDefinition(record.report.datasetKey);
      if (!dsDef || !dsDef.requiredPermissions.some((p) => scope.permissions.has(p))) {
        throw new AnalyticsServiceError(
          `FORBIDDEN: Missing dataset permission to download export for "${record.report.datasetKey}".`,
          403,
          "FORBIDDEN",
        );
      }

      const diskPath = resolveSafeStoragePath(getStorageRoot(), ...record.storageKey.split("/"));
      const bytes = await readFile(diskPath);
      await recordAnalyticsAudit(tx, scope, {
        action: "REPORT_EXPORT_DOWNLOADED",
        entityType: "ReportExport",
        entityId: record.id,
      });

      return {
        fileName: record.fileName,
        mimeType: record.mimeType,
        bytes,
      };
    },
    { allowSuspendedSchoolReadOnly: true },
  );
}

export async function listReportExportsAndSchedules() {
  return runAnalyticsTransaction(
    ["school.reports.view"],
    async (tx, scope) => {
      const [exportsList, schedules, executions] = await Promise.all([
        tx.reportExport.findMany({
          where: { schoolId: scope.schoolId },
          orderBy: { createdAt: "desc" },
          take: 50,
        }),
        tx.reportSchedule.findMany({
          where: { schoolId: scope.schoolId, isActive: true },
          include: { report: { select: { name: true, datasetKey: true } } },
          orderBy: { createdAt: "desc" },
          take: 50,
        }),
        tx.reportExecution.findMany({
          where: { schoolId: scope.schoolId },
          include: { report: { select: { name: true } } },
          orderBy: { executedAt: "desc" },
          take: 50,
        }),
      ]);
      return serializeAnalyticsBigInt({ exports: exportsList, schedules, executions });
    },
    { allowSuspendedSchoolReadOnly: true },
  );
}

export async function shareSavedReport(
  reportId: string,
  input: { shareScope: $Enums.DashboardShareScope; targetId?: string | null; canExport?: boolean },
) {
  return runAnalyticsTransaction(["school.reports.share"], async (tx, scope) => {
    const report = await tx.savedReport.findFirst({
      where: { id: reportId, schoolId: scope.schoolId, archivedAt: null },
    });
    if (!report) {
      throw new AnalyticsServiceError("Saved report not found.", 404, "REPORT_NOT_FOUND");
    }
    const share = await tx.reportShare.create({
      data: {
        schoolId: scope.schoolId,
        reportId: report.id,
        shareScope: input.shareScope,
        targetId: input.targetId ?? null,
        canExport: Boolean(input.canExport),
        sharedById: scope.actorId,
      },
    });
    await recordAnalyticsAudit(tx, scope, {
      action: "REPORT_SHARED",
      entityType: "ReportShare",
      entityId: share.id,
    });
    return serializeAnalyticsBigInt(share);
  });
}

export async function scheduleSavedReport(
  reportId: string,
  input: {
    frequency: "DAILY" | "WEEKLY" | "MONTHLY" | "END_OF_TERM" | "CRON_CUSTOM";
    format?: "CSV" | "XLSX" | "PDF";
    runAtHourUtc?: number;
    dayOfWeek?: number;
    dayOfMonth?: number;
    recipientUserIds?: string[];
  },
) {
  return runAnalyticsTransaction(["school.reports.schedule"], async (tx, scope) => {
    const report = await tx.savedReport.findFirst({
      where: { id: reportId, schoolId: scope.schoolId, archivedAt: null },
    });
    if (!report) {
      throw new AnalyticsServiceError("Saved report not found.", 404, "REPORT_NOT_FOUND");
    }

    const cfg = reportScheduleConfigSchema.parse({
      frequency: input.frequency,
      timezone: scope.timezone,
      runAtHourUtc: input.runAtHourUtc ?? 3,
      dayOfWeek: input.dayOfWeek,
      dayOfMonth: input.dayOfMonth,
      format: input.format ?? "PDF",
      deliveryMode: "SECURE_PORTAL_LINK",
    });

    const nextRunAt = computeNextReportScheduleRunUtc(cfg);
    const created = await tx.reportSchedule.create({
      data: {
        schoolId: scope.schoolId,
        reportId: report.id,
        reportVersionId: report.publishedVersionId,
        frequency: cfg.frequency,
        cronExpression: `0 ${cfg.runAtHourUtc} * * ${cfg.dayOfWeek ?? "*"}`,
        timezone: scope.timezone,
        format: $Enums.ReportExportFormat[cfg.format],
        deliveryChannel: "IN_APP_PORTAL_LINK",
        recipientUserIds: (input.recipientUserIds ?? [scope.actorId]) as Prisma.InputJsonValue,
        nextRunAt,
        lastSlotKey: buildScheduledReportIdempotencyKey(report.id, nextRunAt),
        createdByUserId: scope.actorId,
      },
    });

    await recordAnalyticsAudit(tx, scope, {
      action: "REPORT_SCHEDULED",
      entityType: "ReportSchedule",
      entityId: created.id,
      metadata: { frequency: cfg.frequency, format: cfg.format },
    });

    return serializeAnalyticsBigInt(created);
  });
}

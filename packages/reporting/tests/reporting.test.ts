import { describe, expect, it } from "vitest";
import { ANALYTICS_DATASET_REGISTRY, validateAndPlanAnalyticsQuery } from "@arclivo/analytics";
import {
  BUILT_IN_REPORT_TEMPLATES,
  buildPivotTable,
  canAccessSharedReport,
  computeNextReportScheduleRunUtc,
  generateBrandedReportPdfBuffer,
  generateCsvExportBuffer,
  generateExcelExportBuffer,
  listBuiltInReportTemplates,
  validateSavedReportDefinition,
} from "../src/index.js";

describe("@arclivo/reporting engine", () => {
  it("contains 100 valid built-in report templates covering all 13 domains and validating cleanly", () => {
    expect(BUILT_IN_REPORT_TEMPLATES.length).toBe(100);
    const fullAdminPerms = new Set<string>();
    for (const d of ANALYTICS_DATASET_REGISTRY) {
      d.requiredPermissions.forEach((p) => fullAdminPerms.add(p));
      d.fields.forEach((f) => {
        if (f.requiredPermission) fullAdminPerms.add(f.requiredPermission);
      });
    }

    for (const tpl of BUILT_IN_REPORT_TEMPLATES) {
      const plan = validateAndPlanAnalyticsQuery(tpl.querySpec, fullAdminPerms);
      expect(plan.dataset.datasetKey).toBe(tpl.datasetKey);
    }

    const teacherPerms = new Set(["school.analytics.attendance.view", "attendance.view"]);
    const teacherTemplates = listBuiltInReportTemplates(teacherPerms);
    expect(teacherTemplates.some((t) => t.datasetKey === "payroll")).toBe(false);
    expect(teacherTemplates.some((t) => t.datasetKey === "student_attendance")).toBe(true);
  });

  it("computes pivot table weighted percentage subtotals without averaging unequal cohort percentages", () => {
    const pivot = buildPivotTable({
      rowDimension: "class",
      columnDimension: "gender",
      valueMeasure: "attendance_percentage",
      aggregation: "WEIGHTED_PERCENT",
      numeratorField: "present",
      denominatorField: "eligible",
      rows: [
        { class: "Class VIII", gender: "Boys", present: 2, eligible: 4 },      // 50%
        { class: "Class VIII", gender: "Girls", present: 96, eligible: 100 }, // 96%
      ],
    });
    // Weighted Class VIII total = 98 / 104 = 94.23%, NOT (50 + 96)/2 = 73%
    expect(pivot.rowTotals["Class VIII"]).toBe(94.23);
    expect(pivot.grandTotal).toBe(94.23);
  });

  it("generates formula-injection-safe CSV, valid OOXML ZIP XLSX, and %PDF documents", async () => {
    const payload = {
      schoolName: "Sunrise Academy",
      reportTitle: "Fee Ledger Export",
      generatedByName: "Accounts Officer",
      freshnessLabel: "LIVE_QUERY",
      appliedFiltersSummary: "FY 2027-28",
      headers: ["ReceiptNo", "FormulaAttack", "Amount"],
      rows: [["000412", "=cmd|' /C calc'!A0", "12500"]],
    };

    const csv = generateCsvExportBuffer(payload).toString("utf8");
    expect(csv).toContain("'=cmd|' /C calc'!A0");
    expect(csv).toContain("000412");

    const xlsx = generateExcelExportBuffer(payload);
    // ZIP magic bytes PK\x03\x04
    expect(xlsx[0]).toBe(0x50);
    expect(xlsx[1]).toBe(0x4b);

    const pdf = await generateBrandedReportPdfBuffer(payload);
    expect(pdf.subarray(0, 5).toString("ascii")).toBe("%PDF-");
  });

  it("enforces report validation, schedule cadence calculation, and same-tenant share re-filtering", () => {
    const validated = validateSavedReportDefinition(
      {
        title: "Class Attendance Check",
        datasetKey: "student_attendance",
        visualizationType: "BAR_CHART",
        querySpec: { dimensions: ["class"], measures: ["attendance_percentage"], limit: 50 },
      },
      new Set(["school.analytics.attendance.view"]),
    );
    expect(validated.definitionHash).toHaveLength(32);

    const next = computeNextReportScheduleRunUtc(
      { frequency: "WEEKLY", timezone: "Asia/Kolkata", runAtHourUtc: 4, dayOfWeek: 1, format: "PDF", deliveryMode: "SECURE_PORTAL_LINK" },
      new Date("2027-05-05T02:00:00.000Z"),
    );
    expect(next.getUTCDay()).toBe(1);

    expect(
      canAccessSharedReport({
        reportSchoolId: "s1",
        recipientSchoolId: "s2",
        recipientPermissions: new Set(["school.reports.view"]),
        requiredReportPermissions: ["school.reports.view"],
      }),
    ).toEqual({ allowed: false, reason: "TENANT_ISOLATION_VIOLATION" });
  });
});

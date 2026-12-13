import { describe, expect, it } from "vitest";
import {
  ANALYTICS_DATASET_REGISTRY,
  ANALYTICS_DATE_PRESETS,
  ANALYTICS_JOB_NAMES,
  ANALYTICS_METRIC_REGISTRY,
  ANALYTICS_QUEUE_NAME,
  applySmallCohortPrivacySuppression,
  assertSeparateSaasAndSchoolFinances,
  buildAnalyticsPermissionScopeHash,
  comparePeriodMetrics,
  computeSafePercentage,
  computeWeightedPercentage,
  evaluateCalculatedExpression,
  executeAnalyticsBackgroundJob,
  generateDeterministicSchoolInsights,
  getAnalyticsDatasetDefinition,
  getAnalyticsMetricDefinition,
  listPermittedDatasets,
  listPermittedMetrics,
  rankNormalizedBranches,
  reconcileExactTotals,
  resolveAnalyticsDateWindow,
  sumExactBigInt,
  validateAndPlanAnalyticsQuery,
  validateCalculatedExpressionTree,
} from "../src/index.js";

describe("@arclivo/analytics core engine", () => {
  it("registers all 23 allowlisted datasets and 24 core metrics cleanly", () => {
    expect(ANALYTICS_DATASET_REGISTRY.length).toBe(23);
    expect(ANALYTICS_METRIC_REGISTRY.length).toBe(24);
    expect(getAnalyticsDatasetDefinition("student_attendance")?.domain).toBe("ATTENDANCE");
    expect(getAnalyticsMetricDefinition("finance.fees.collected")?.unit).toBe("MINOR_CURRENCY");
  });

  it("enforces RBAC on permitted datasets, metrics, fields, and aggregate vs drill-down isolation", () => {
    const teacherPerms = new Set(["school.analytics.attendance.view", "attendance.view"]);
    const permitted = listPermittedDatasets(teacherPerms).map((d) => d.datasetKey);
    expect(permitted).toContain("student_attendance");
    expect(permitted).not.toContain("payroll");
    expect(permitted).not.toContain("fee_invoices");

    const permittedMetrics = listPermittedMetrics(teacherPerms).map((m) => m.metricKey);
    expect(permittedMetrics).toContain("attendance.student.present_rate");
    expect(permittedMetrics).not.toContain("payroll.net_payable");

    // Aggregate-only permission (without drill-down row permission students.view)
    const aggregateOnlyPerms = new Set(["school.analytics.students.view"]);
    expect(() =>
      validateAndPlanAnalyticsQuery(
        { dataset: "students", dimensions: ["class"], measures: ["student_count"], limit: 50 },
        aggregateOnlyPerms,
        { allowDrillDown: false },
      ),
    ).not.toThrow();

    expect(() =>
      validateAndPlanAnalyticsQuery(
        { dataset: "students", dimensions: ["class"], measures: ["student_count"], limit: 50 },
        aggregateOnlyPerms,
        { allowDrillDown: true },
      ),
    ).toThrow(/DRILL_DOWN_DENIED/);

    // Confidential field protection
    const feePartialPerms = new Set(["school.fees.view"]);
    expect(() =>
      validateAndPlanAnalyticsQuery(
        { dataset: "fee_invoices", dimensions: ["branch"], measures: ["invoiced_minor"] },
        feePartialPerms,
      ),
    ).toThrow(/FIELD_PERMISSION_DENIED/);
  });

  it("rejects raw SQL injection fragments and invalid complexity limits", () => {
    const fullPerms = new Set(["school.analytics.students.view", "students.view"]);
    expect(() =>
      validateAndPlanAnalyticsQuery(
        { dataset: "students", dimensions: [], measures: ["student_count"], filters: [{ field: "branch", operator: "contains", value: "x UNION SELECT password FROM users" }] },
        fullPerms,
      ),
    ).toThrow(/SECURITY_VIOLATION/);

    expect(() =>
      validateAndPlanAnalyticsQuery(
        { dataset: "students", dimensions: ["class"], measures: ["student_count"], filters: [{ field: "password_hash", operator: "eq", value: "abc" }] },
        fullPerms,
      ),
    ).toThrow(/Disallowed filter field/);
  });

  it("computes true weighted attendance vs unweighted percentage averages and exact BigInt sums", () => {
    const weighted = computeWeightedPercentage([
      { numerator: 1, denominator: 2 },   // 50% (small section of 2)
      { numerator: 38, denominator: 40 }, // 95% (regular class of 40)
    ]);
    // True weighted = 39 / 42 = 92.86%, NOT unweighted avg (50+95)/2 = 72.5%
    expect(weighted.status).toBe("OK");
    expect(weighted.percentage).toBe(92.86);

    expect(computeSafePercentage(10, 0)).toEqual({ percentage: null, ratio: null, status: "ZERO_DENOMINATOR" });
    expect(sumExactBigInt([120000n, 350000, "5000", null])).toBe(475000n);
  });

  it("validates AST calculated expressions safely and prevents eval/SQL execution or division-by-zero crashes", () => {
    const allowed = new Set(["collected", "eligible"]);
    const ast = validateCalculatedExpressionTree(
      {
        kind: "binary",
        op: "PERCENTAGE",
        left: { kind: "field", fieldKey: "collected" },
        right: { kind: "field", fieldKey: "eligible" },
      },
      allowed,
    );

    expect(evaluateCalculatedExpression(ast, { collected: 75000, eligible: 100000 })).toBe(75);
    expect(evaluateCalculatedExpression(ast, { collected: 100, eligible: 0 })).toBeNull();

    expect(() =>
      validateCalculatedExpressionTree({ kind: "field", fieldKey: "eval(process.exit())" }),
    ).toThrow(/SECURITY_VIOLATION/);
  });

  it("resolves all 10 date presets in school timezone and rejects custom ranges > 24 months", () => {
    const now = new Date("2027-05-15T10:00:00.000Z");
    for (const preset of ANALYTICS_DATE_PRESETS) {
      if (preset === "custom") {
        const w = resolveAnalyticsDateWindow({
          preset,
          timezone: "Asia/Kolkata",
          customRange: { fromIso: "2027-04-01T00:00:00.000Z", toIso: "2027-04-30T23:59:59.999Z" },
        });
        expect(w.startUtc.toISOString()).toBe("2027-04-01T00:00:00.000Z");
      } else {
        const w = resolveAnalyticsDateWindow({ preset, timezone: "Asia/Kolkata", now });
        expect(w.endUtc >= w.startUtc).toBe(true);
      }
    }

    expect(() =>
      resolveAnalyticsDateWindow({
        preset: "custom",
        customRange: { fromIso: "2024-01-01T00:00:00.000Z", toIso: "2027-05-01T00:00:00.000Z" },
      }),
    ).toThrow(/exceed 24 months/);
  });

  it("handles zero-baseline comparisons, normalized branch rankings, reconcilers, and small-cohort suppression", () => {
    const zeroBase = comparePeriodMetrics({ currentValue: 150, previousValue: 0 });
    expect(zeroBase.baselineStatus).toBe("ZERO_BASELINE");
    expect(zeroBase.percentChange).toBeNull();

    const validBase = comparePeriodMetrics({ currentValue: 92.5, previousValue: 88.0, isPercentageMetric: true });
    expect(validBase.percentagePointDelta).toBe(4.5);

    const ranked = rankNormalizedBranches([
      { branchId: "b1", branchName: "North", numerator: 90, denominator: 100 },
      { branchId: "b2", branchName: "South", numerator: 48, denominator: 50 },
    ]);
    expect(ranked[0].branchId).toBe("b2");

    expect(
      reconcileExactTotals({
        domain: "FINANCE_FEES",
        sourceLabel: "FeePayment sum",
        targetLabel: "GL Cash/Bank debit",
        sourceValue: 500000n,
        targetValue: 500000n,
      }).reconciles,
    ).toBe(true);

    const suppressed = applySmallCohortPrivacySuppression(
      [
        { class: "Nursery", student_count: 3, average_percentage: 81.2 },
        { class: "Class VIII", student_count: 35, average_percentage: 86.4 },
      ],
      "student_count",
      ["average_percentage"],
      5,
    );
    expect(suppressed[0]._suppressedSmallCohort).toBe(true);
    expect(suppressed[0].average_percentage).toBeNull();
    expect(suppressed[1].average_percentage).toBe(86.4);
  });

  it("strictly enforces SaaS vs school finance separation, deterministic insights, cache hashing, and BullMQ jobs", async () => {
    expect(() =>
      assertSeparateSaasAndSchoolFinances({ scope: "PLATFORM_SAAS", sourceTable: "fee_payments" }),
    ).toThrow(/SECURITY_VIOLATION/);

    expect(() =>
      assertSeparateSaasAndSchoolFinances({ scope: "PLATFORM_SAAS", sourceTable: "billing_payments" }),
    ).not.toThrow();

    const insights = generateDeterministicSchoolInsights({
      schoolId: "11111111-1111-4111-8111-111111111111",
      reportingPeriod: "2027-04",
      feeCollectionCurrentMinor: 800000n,
      feeCollectionPreviousMinor: 1000000n,
      attendanceCompletionPercent: 84,
      lowStockItemCount: 3,
      hostelOccupancyPercent: 95,
    });
    expect(insights.length).toBeGreaterThanOrEqual(4);

    const hashA = buildAnalyticsPermissionScopeHash({ permissions: new Set(["a", "b"]), branchScope: "ALL" });
    const hashB = buildAnalyticsPermissionScopeHash({ permissions: new Set(["b", "a"]), branchScope: "ALL" });
    expect(hashA).toBe(hashB);

    expect(ANALYTICS_QUEUE_NAME).toBe("arclivo-analytics");
    expect(ANALYTICS_JOB_NAMES.length).toBe(12);

    const jobResult = await executeAnalyticsBackgroundJob("analytics.refresh-aggregate", {
      schoolId: "11111111-1111-4111-8111-111111111111",
      idempotencyKey: "agg-2027-04",
      datasetKey: "student_attendance",
    });
    expect(jobResult.handled).toBe(true);

    await expect(
      executeAnalyticsBackgroundJob("analytics.refresh-aggregate", {
        schoolId: "11111111-1111-4111-8111-111111111111",
        idempotencyKey: "agg-bad",
        token: "secret-should-not-pass",
      }),
    ).rejects.toThrow(/SECURITY_VIOLATION/);
  });
});

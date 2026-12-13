import { comparePeriodMetrics } from "../comparisons/index.js";
import type { AnalyticsFreshnessMode } from "../types/index.js";

export interface AnalyticsInsightCandidate {
  dedupeKey: string;
  sourceMetricKey: string;
  reportingPeriod: string;
  measuredValueText: string;
  thresholdText: string;
  severity: "INFO" | "WARNING" | "CRITICAL";
  title: string;
  explanation: string;
  suggestedAction: string;
  freshnessMode: AnalyticsFreshnessMode;
}

export function generateDeterministicSchoolInsights(input: {
  schoolId: string;
  reportingPeriod: string;
  feeCollectionCurrentMinor?: bigint | null;
  feeCollectionPreviousMinor?: bigint | null;
  attendanceCompletionPercent?: number | null;
  lowStockItemCount?: number;
  hostelOccupancyPercent?: number | null;
  communicationFailurePercent?: number | null;
  openAutomationDeadLetters?: number;
}): AnalyticsInsightCandidate[] {
  const insights: AnalyticsInsightCandidate[] = [];

  if (
    input.feeCollectionCurrentMinor !== undefined &&
    input.feeCollectionCurrentMinor !== null &&
    input.feeCollectionPreviousMinor !== undefined &&
    input.feeCollectionPreviousMinor !== null &&
    input.feeCollectionPreviousMinor > 0n
  ) {
    const cmp = comparePeriodMetrics({
      currentValue: Number(input.feeCollectionCurrentMinor),
      previousValue: Number(input.feeCollectionPreviousMinor),
    });
    if (cmp.percentChange !== null && cmp.percentChange <= -15) {
      insights.push({
        dedupeKey: `insight:fee-drop:${input.reportingPeriod}`,
        sourceMetricKey: "finance.fees.collected",
        reportingPeriod: input.reportingPeriod,
        measuredValueText: `${cmp.percentChange}% vs previous period`,
        thresholdText: "<= -15%",
        severity: "WARNING",
        title: "Verified fee collections decreased significantly",
        explanation: `Current fee collections dropped by ${Math.abs(cmp.percentChange)}% compared with the prior equivalent reporting period.`,
        suggestedAction: "Review overdue fee invoices and schedule fee pre-due reminder templates.",
        freshnessMode: "LIVE_QUERY",
      });
    }
  }

  if (
    input.attendanceCompletionPercent !== undefined &&
    input.attendanceCompletionPercent !== null &&
    input.attendanceCompletionPercent < 90
  ) {
    insights.push({
      dedupeKey: `insight:att-incomplete:${input.reportingPeriod}`,
      sourceMetricKey: "attendance.student.submission_completeness",
      reportingPeriod: input.reportingPeriod,
      measuredValueText: `${input.attendanceCompletionPercent}% submitted`,
      thresholdText: ">= 90%",
      severity: "WARNING",
      title: "Incomplete daily attendance submission coverage",
      explanation: `Only ${input.attendanceCompletionPercent}% of active sections completed attendance submission for ${input.reportingPeriod}.`,
      suggestedAction: "Inspect unmarked classes on Attendance Dashboard before triggering absence alerts.",
      freshnessMode: "LIVE_QUERY",
    });
  }

  if ((input.lowStockItemCount ?? 0) > 0) {
    insights.push({
      dedupeKey: `insight:inv-lowstock:${input.reportingPeriod}`,
      sourceMetricKey: "inventory_movements",
      reportingPeriod: input.reportingPeriod,
      measuredValueText: `${input.lowStockItemCount} items below reorder point`,
      thresholdText: "0 critical stockouts",
      severity: "WARNING",
      title: "Inventory items below approved reorder point",
      explanation: `${input.lowStockItemCount} tracked stock item(s) dropped at or below configured warehouse reorder minimum.`,
      suggestedAction: "Review storekeeper purchase requisition drafts under Procurement.",
      freshnessMode: "LIVE_QUERY",
    });
  }

  if ((input.hostelOccupancyPercent ?? 0) >= 92) {
    insights.push({
      dedupeKey: `insight:hostel-cap:${input.reportingPeriod}`,
      sourceMetricKey: "hostel.occupancy_rate",
      reportingPeriod: input.reportingPeriod,
      measuredValueText: `${input.hostelOccupancyPercent}% occupied`,
      thresholdText: ">= 92% high utilization",
      severity: "INFO",
      title: "Hostel bed utilization approaching configured capacity",
      explanation: `Active hostel bed occupancy is at ${input.hostelOccupancyPercent}%.`,
      suggestedAction: "Verify upcoming residential allocation availability with Hostel Warden.",
      freshnessMode: "LIVE_QUERY",
    });
  }

  if ((input.communicationFailurePercent ?? 0) > 10) {
    insights.push({
      dedupeKey: `insight:comm-fail:${input.reportingPeriod}`,
      sourceMetricKey: "communication.delivery_rate",
      reportingPeriod: input.reportingPeriod,
      measuredValueText: `${input.communicationFailurePercent}% failures`,
      thresholdText: "<= 10% failure threshold",
      severity: "CRITICAL",
      title: "Communication delivery failures exceeded threshold",
      explanation: `Outbound failure rate reached ${input.communicationFailurePercent}%. Check provider credentials or suppression lists.`,
      suggestedAction: "Open Communication Provider Health panel to inspect WhatsApp/SMTP status.",
      freshnessMode: "LIVE_QUERY",
    });
  }

  if ((input.openAutomationDeadLetters ?? 0) > 5) {
    insights.push({
      dedupeKey: `insight:auto-dlq:${input.reportingPeriod}`,
      sourceMetricKey: "automation.success_rate",
      reportingPeriod: input.reportingPeriod,
      measuredValueText: `${input.openAutomationDeadLetters} open dead letters`,
      thresholdText: "<= 5 open items",
      severity: "WARNING",
      title: "Automation workflow failure backlog increased",
      explanation: `${input.openAutomationDeadLetters} workflow executions sit in OPEN dead-letter status.`,
      suggestedAction: "Review failed executions under /portal/automation/failed.",
      freshnessMode: "LIVE_QUERY",
    });
  }

  return insights;
}

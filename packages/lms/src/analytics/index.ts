export interface LmsAnalyticsCohortSummary {
  totalEligibleStudents: number;
  submittedCount: number;
  pendingGradingCount: number;
  gradedCount: number;
  submissionRatePercent: number;
  lowEngagementStudentCount: number;
}

/**
 * Calculates factual cohort engagement rates using explicit eligible student denominators.
 * Never fabricates rates or generates automated psychological/IQ student labels.
 */
export function summarizeAssignmentCohortMetrics(input: {
  totalEligibleStudents: number;
  submittedCount: number;
  pendingGradingCount: number;
  gradedCount: number;
  lowEngagementStudentCount: number;
}): LmsAnalyticsCohortSummary {
  const denom = Math.max(0, input.totalEligibleStudents);
  const rate =
    denom > 0 ? Math.min(100, Math.round((Math.min(denom, input.submittedCount) / denom) * 10000) / 100) : 0;
  return {
    totalEligibleStudents: denom,
    submittedCount: Math.max(0, input.submittedCount),
    pendingGradingCount: Math.max(0, input.pendingGradingCount),
    gradedCount: Math.max(0, input.gradedCount),
    submissionRatePercent: rate,
    lowEngagementStudentCount: Math.max(0, input.lowEngagementStudentCount),
  };
}

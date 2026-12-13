import type { StudentResultStatus } from "../types/index";

export interface AnalyticsStudentInput {
  studentId: string;
  className: string;
  sectionName: string | null;
  percentage: number;
  overallGrade: string | null;
  status: StudentResultStatus;
  subjectResults: ReadonlyArray<{
    subjectCode: string;
    subjectName: string;
    obtainedMarks: number;
    maxMarks: number;
    percentage: number;
    status: StudentResultStatus;
    isMissingAssessment: boolean;
  }>;
}

/**
 * Computes academic performance analytics with explicit denominators.
 * Never treats missing assessments or EXEMPTED entries as numerical zero in subject averages.
 */
export function buildExaminationAnalytics(students: readonly AnalyticsStudentInput[]) {
  const evaluated = students.filter((s) => s.status !== "INCOMPLETE" && s.status !== "WITHHELD" && s.status !== "EXEMPTED");
  const passCount = evaluated.filter((s) => s.status === "PASS").length;
  const passPercentage =
    evaluated.length > 0 ? Math.round((passCount / evaluated.length) * 10000) / 100 : 0;

  const gradeDistribution = new Map<string, number>();
  for (const s of evaluated) {
    const label = s.overallGrade ?? s.status;
    gradeDistribution.set(label, (gradeDistribution.get(label) ?? 0) + 1);
  }

  const subjectMap = new Map<
    string,
    { subjectName: string; evaluatedCount: number; pctSum: number; passCount: number; failCount: number; missingCount: number }
  >();
  for (const s of students) {
    for (const sr of s.subjectResults) {
      const bucket = subjectMap.get(sr.subjectCode) ?? {
        subjectName: sr.subjectName,
        evaluatedCount: 0,
        pctSum: 0,
        passCount: 0,
        failCount: 0,
        missingCount: 0,
      };
      if (sr.isMissingAssessment || sr.status === "INCOMPLETE" || sr.status === "EXEMPTED") {
        bucket.missingCount += 1;
      } else {
        bucket.evaluatedCount += 1;
        bucket.pctSum += sr.percentage;
        if (sr.status === "PASS") bucket.passCount += 1;
        else if (sr.status === "FAIL") bucket.failCount += 1;
      }
      subjectMap.set(sr.subjectCode, bucket);
    }
  }

  const subjectAverages = [...subjectMap.entries()].map(([subjectCode, m]) => ({
    subjectCode,
    subjectName: m.subjectName,
    evaluatedCount: m.evaluatedCount,
    missingCount: m.missingCount,
    averagePercentage: m.evaluatedCount > 0 ? Math.round((m.pctSum / m.evaluatedCount) * 100) / 100 : 0,
    passCount: m.passCount,
    failCount: m.failCount,
  }));

  return {
    totalStudents: students.length,
    evaluatedDenominator: evaluated.length,
    passCount,
    passPercentage,
    incompleteCount: students.filter((s) => s.status === "INCOMPLETE").length,
    gradeDistribution: [...gradeDistribution.entries()].map(([grade, count]) => ({ grade, count })),
    subjectAverages,
  };
}

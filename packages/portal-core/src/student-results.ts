export interface StudentResultItem {
  id: string;
  examinationId: string;
  obtainedMarksTotal: number | string;
  maxMarksTotal: number | string;
  percentage: number | string;
  overallGrade: string | null;
  gpa?: number | null;
  status: string;
  rankInClass?: number | null;
  rankInSection?: number | null;
  examination: {
    id: string;
    code: string;
    name: string;
    status: string;
    termName?: string | null;
    examTypeName?: string | null;
    startDate?: string;
    rankingEnabled?: boolean;
  };
  academicClass: { id: string; name: string };
  remarks?: Array<{ id: string; role: string; text: string }>;
  subjectResults: Array<{
    id: string;
    subject: { id: string; code: string; name: string; colorHex?: string | null };
    obtainedMarks: number | string;
    maxMarks: number | string;
    percentage?: number | string;
    grade: string | null;
    status?: string;
    isMissingAssessment?: boolean;
    remark?: string | null;
  }>;
}

export interface StudentReportCard {
  id: string;
  studentResultId?: string;
  issuedAt: string;
  examination: { id: string; name: string; code: string; startDate: string };
  resultVersion: { isPublished: boolean };
  pdfUrl: string;
}

const labels: Record<string, string> = {
  PASS: "Passed",
  FAIL: "Failed",
  COMPARTMENT: "Compartment",
  ABSENT: "Absent",
  INCOMPLETE: "Incomplete",
  WITHHELD: "Withheld",
  EXEMPTED: "Exempted",
  NOT_APPLICABLE: "Not applicable",
};

type OverallScore = Pick<
  StudentResultItem,
  "obtainedMarksTotal" | "maxMarksTotal" | "percentage" | "overallGrade" | "rankInClass"
> & {
  status?: string;
  examination: { name: string; rankingEnabled?: boolean };
};
type SubjectScore = Omit<StudentResultItem["subjectResults"][number], "subject">;

export function studentScore(row: OverallScore | SubjectScore) {
  const overall = "maxMarksTotal" in row;
  const obtained = overall ? row.obtainedMarksTotal : row.obtainedMarks;
  const max = overall ? row.maxMarksTotal : row.maxMarks;
  const status = row.status ?? "";
  const missing = !overall && row.isMissingAssessment;
  const label = missing && status !== "ABSENT" ? "Pending Marks" : (labels[status] ?? "");
  const pct = row.percentage ?? (100 * Number(obtained)) / Number(max);
  // Missing assessments must not be plotted as a zero. Keep actual zero marks.
  const available =
    !missing &&
    !["INCOMPLETE", "WITHHELD", "EXEMPTED", "NOT_APPLICABLE", "ABSENT"].includes(status) &&
    Number(max) > 0 &&
    Number.isFinite(Number(max)) &&
    obtained != null &&
    String(obtained).trim() !== "" &&
    Number.isFinite(Number(obtained)) &&
    String(pct).trim() !== "" &&
    Number.isFinite(Number(pct));
  const percentage = available ? Number(pct) : null;
  return {
    label: label || (available ? "" : "Pending Marks"),
    marks: available ? `${obtained} / ${max}` : null,
    grade: available ? (overall ? row.overallGrade : row.grade) : null,
    percentage,
    percentText: percentage === null ? "—" : `${Number(percentage.toFixed(2))}%`,
    progress: percentage === null ? null : Math.min(1, Math.max(0, percentage / 100)),
    rank: available && overall && row.examination.rankingEnabled ? (row.rankInClass ?? null) : null,
  };
}

// Server order is most recent first. Never substitute a different exam for a stale deep link.
export function selectedStudentResult(results: StudentResultItem[], examId?: string | null) {
  return examId ? results.find((r) => r.examination.id === examId) : results[0];
}

export function studentReportFor(result: StudentResultItem, cards: StudentReportCard[]) {
  return cards.find(
    (card) =>
      card.resultVersion.isPublished &&
      card.examination.id === result.examination.id &&
      (!card.studentResultId || card.studentResultId === result.id),
  );
}

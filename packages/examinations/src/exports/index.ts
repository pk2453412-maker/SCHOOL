import { serializeExamCsv } from "../policies/index";

export interface TabulationExportRow {
  admissionNumber: string;
  studentName: string;
  className: string;
  obtainedTotal: number;
  maxTotal: number;
  percentage: number;
  overallGrade: string;
  status: string;
}

export function exportTabulationRegisterCsv(rows: readonly TabulationExportRow[]): string {
  return serializeExamCsv(
    ["Admission Number", "Student Name", "Class", "Obtained Marks", "Maximum Marks", "Percentage", "Grade", "Status"],
    rows.map((r) => [
      r.admissionNumber,
      r.studentName,
      r.className,
      r.obtainedTotal,
      r.maxTotal,
      r.percentage,
      r.overallGrade,
      r.status,
    ]),
  );
}

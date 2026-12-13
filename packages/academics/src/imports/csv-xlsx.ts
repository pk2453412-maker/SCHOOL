import {
  buildXlsxBuffer,
  parseCsvTable,
  parseXlsxBuffer,
  serializeCsvTable,
  type ParsedTabularSheet,
} from "@arclivo/students/imports";
import { sanitizeSpreadsheetCell } from "@arclivo/students/policies";

export { buildXlsxBuffer, parseCsvTable, parseXlsxBuffer, serializeCsvTable, sanitizeSpreadsheetCell, type ParsedTabularSheet };

export const ACADEMIC_IMPORT_TEMPLATES = {
  GRADES_CLASSES: {
    headers: ["grade_code", "grade_name", "stage", "class_code", "class_name", "branch_code", "max_capacity"] as const,
    sampleRows: [
      ["C08", "Class 8", "MIDDLE", "VIII", "Class VIII", "MAIN", "120"],
      ["C09", "Class 9", "SECONDARY", "IX", "Class IX", "MAIN", "120"],
    ],
  },
  SECTIONS: {
    headers: ["class_code", "section_code", "section_name", "branch_code", "max_capacity", "homeroom_code"] as const,
    sampleRows: [
      ["VIII", "A", "Section A", "MAIN", "40", "R-101"],
      ["VIII", "B", "Section B", "MAIN", "40", "R-102"],
    ],
  },
  SUBJECTS: {
    headers: ["subject_code", "subject_name", "short_name", "category", "has_theory", "has_practical", "required_room_type"] as const,
    sampleRows: [
      ["MATH", "Mathematics", "Math", "CORE", "true", "false", "STANDARD_CLASSROOM"],
      ["PHY", "Physics", "Phy", "PRACTICAL", "true", "true", "SCIENCE_LAB"],
    ],
  },
  CLASSROOMS: {
    headers: ["room_code", "room_name", "branch_code", "building", "floor", "capacity", "room_type", "is_shared"] as const,
    sampleRows: [
      ["R-101", "Room 101", "MAIN", "Academic Block A", "First Floor", "45", "STANDARD_CLASSROOM", "true"],
      ["LAB-SCI-1", "Physics & Science Lab", "MAIN", "Science Wing", "Second Floor", "35", "SCIENCE_LAB", "true"],
    ],
  },
  TEACHER_ASSIGNMENTS: {
    headers: ["employee_code", "class_code", "section_code", "subject_code", "branch_code", "required_weekly_periods", "consecutive_periods"] as const,
    sampleRows: [
      ["TCH-2027-0101", "VIII", "A", "MATH", "MAIN", "6", "1"],
      ["TCH-2027-0102", "VIII", "A", "PHY", "MAIN", "4", "2"],
    ],
  },
  TIMETABLE: {
    headers: ["weekday", "period_code", "class_code", "section_code", "subject_code", "employee_code", "room_code"] as const,
    sampleRows: [
      ["1", "P1", "VIII", "A", "MATH", "TCH-2027-0101", "R-101"],
      ["1", "P2", "VIII", "A", "PHY", "TCH-2027-0102", "LAB-SCI-1"],
    ],
  },
} as const;

export type AcademicImportScope = keyof typeof ACADEMIC_IMPORT_TEMPLATES;

export function buildAcademicImportTemplateFile(scope: AcademicImportScope, format: "csv" | "xlsx"): Buffer {
  const tmpl = ACADEMIC_IMPORT_TEMPLATES[scope];
  const rows = tmpl.sampleRows.map((row) => row.map((cell) => sanitizeSpreadsheetCell(cell)));
  if (format === "xlsx") {
    return buildXlsxBuffer(scope, [...tmpl.headers], rows);
  }
  return Buffer.from(serializeCsvTable([...tmpl.headers], rows), "utf8");
}

export function serializeAcademicExportCsv(headers: string[], rows: Array<Array<string | number | boolean | null | undefined>>): string {
  const safeRows = rows.map((row) => row.map((cell) => sanitizeSpreadsheetCell(cell ?? "")));
  return serializeCsvTable(headers, safeRows);
}

export function buildAcademicExportXlsx(
  sheetName: string,
  headers: string[],
  rows: Array<Array<string | number | boolean | null | undefined>>,
): Buffer {
  const safeRows = rows.map((row) => row.map((cell) => sanitizeSpreadsheetCell(cell ?? "")));
  return buildXlsxBuffer(sheetName, headers, safeRows);
}

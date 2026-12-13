import {
  buildXlsxBuffer,
  parseCsvTable,
  parseXlsxBuffer,
  serializeCsvTable,
  type ParsedTabularSheet,
} from "@arclivo/students/imports";
import { sanitizeSpreadsheetCell } from "@arclivo/students/policies";

export { buildXlsxBuffer, parseCsvTable, parseXlsxBuffer, serializeCsvTable, sanitizeSpreadsheetCell, type ParsedTabularSheet };

export const ATTENDANCE_IMPORT_TEMPLATES = {
  STUDENT_DAILY: {
    headers: ["admission_number", "attendance_date", "branch_code", "academic_session", "class_code", "section_code", "attendance_status", "remarks"] as const,
    sampleRows: [
      ["ADM-2026-0001", "2026-05-04", "MAIN", "2026-27", "VIII", "A", "PRESENT", "On time"],
      ["ADM-2026-0002", "2026-05-04", "MAIN", "2026-27", "VIII", "A", "ABSENT", "Guardian informed"],
    ],
  },
  EMPLOYEE_DAILY: {
    headers: ["employee_code", "attendance_date", "check_in", "check_out", "attendance_status", "source_event_id", "remarks"] as const,
    sampleRows: [
      ["TCH-2026-0101", "2026-05-04", "2026-05-04T08:02:00Z", "2026-05-04T14:35:00Z", "PRESENT", "imp-20260504-001", "Regular shift"],
    ],
  },
} as const;

export type AttendanceImportScope = keyof typeof ATTENDANCE_IMPORT_TEMPLATES;

export function buildAttendanceImportTemplateFile(scope: AttendanceImportScope, format: "csv" | "xlsx"): Buffer {
  const tmpl = ATTENDANCE_IMPORT_TEMPLATES[scope];
  const rows = tmpl.sampleRows.map((row) => row.map((cell) => sanitizeSpreadsheetCell(cell)));
  if (format === "xlsx") {
    return buildXlsxBuffer(scope, [...tmpl.headers], rows);
  }
  return Buffer.from(serializeCsvTable([...tmpl.headers], rows), "utf8");
}

export function serializeAttendanceExportCsv(headers: string[], rows: Array<Array<string | number | boolean | null | undefined>>): string {
  const safeRows = rows.map((row) => row.map((cell) => sanitizeSpreadsheetCell(cell ?? "")));
  return serializeCsvTable(headers, safeRows);
}

export function buildAttendanceExportXlsx(
  sheetName: string,
  headers: string[],
  rows: Array<Array<string | number | boolean | null | undefined>>,
): Buffer {
  const safeRows = rows.map((row) => row.map((cell) => sanitizeSpreadsheetCell(cell ?? "")));
  return buildXlsxBuffer(sheetName, headers, safeRows);
}

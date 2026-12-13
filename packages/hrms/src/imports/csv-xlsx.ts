import {
  buildXlsxBuffer,
  parseCsvTable,
  parseXlsxBuffer,
  serializeCsvTable,
  type ParsedTabularSheet,
} from "@arclivo/students/imports";
import { sanitizeSpreadsheetCell } from "@arclivo/students/policies";

export { buildXlsxBuffer, parseCsvTable, parseXlsxBuffer, serializeCsvTable, sanitizeSpreadsheetCell, type ParsedTabularSheet };

export const STANDARD_EMPLOYEE_IMPORT_COLUMNS = [
  "employee_code",
  "first_name",
  "middle_name",
  "last_name",
  "category",
  "employment_type",
  "department_code",
  "designation_code",
  "branch_code",
  "joining_date",
  "official_email",
  "personal_phone",
  "date_of_birth",
  "gender",
  "is_teacher",
  "highest_qualification",
  "subject_expertise",
  "employment_status",
] as const;

export type StandardEmployeeImportColumn = (typeof STANDARD_EMPLOYEE_IMPORT_COLUMNS)[number];

const FICTIONAL_EMPLOYEE_SAMPLE_ROWS: ReadonlyArray<ReadonlyArray<string>> = [
  [
    "TCH-2027-0101",
    "Meera",
    "",
    "Kulkarni",
    "TEACHING",
    "PERMANENT",
    "MATH",
    "SR_TCH",
    "MAIN",
    "2026-06-15",
    "meera.kulkarni@example.test",
    "+15550108001",
    "1990-08-19",
    "FEMALE",
    "true",
    "M.Sc Mathematics, B.Ed",
    "Algebra|Calculus",
    "ACTIVE",
  ],
  [
    "EMP-000102",
    "Vikram",
    "R.",
    "Desai",
    "ADMIN",
    "PROBATION",
    "ADMIN",
    "ACC",
    "MAIN",
    "2026-07-01",
    "vikram.desai@example.test",
    "+15550108002",
    "1988-03-11",
    "MALE",
    "false",
    "M.Com",
    "",
    "ACTIVE",
  ],
];

export function generateSampleEmployeeImportCsv(): string {
  return serializeCsvTable(STANDARD_EMPLOYEE_IMPORT_COLUMNS, FICTIONAL_EMPLOYEE_SAMPLE_ROWS);
}

export function generateSampleEmployeeImportXlsx(): Buffer {
  return buildXlsxBuffer("EmployeeImportTemplate", STANDARD_EMPLOYEE_IMPORT_COLUMNS, FICTIONAL_EMPLOYEE_SAMPLE_ROWS);
}

export function parseUploadedEmployeeTabularFile(fileName: string, buffer: Buffer): ParsedTabularSheet {
  const lower = fileName.trim().toLowerCase();
  if (lower.endsWith(".xlsx")) {
    return parseXlsxBuffer(buffer);
  }
  return parseCsvTable(buffer.toString("utf8"));
}

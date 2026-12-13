# Phase 17 Architecture — Bulk CSV/Excel Import & Permission-Checked Exports

## Pure-Node Safe Tabular Processing (`packages/students/src/imports/csv-xlsx.ts`)
- **CSV (`parseCsvTable` / `serializeCsvTable`)**: RFC-4180 parser handling quoted commas/newlines, stripping UTF-8 BOM, preserving leading zeros in identifiers, phone numbers, roll numbers, and postal codes (`"005"`, `"06270"`), and rejecting formula payloads (`=`, `@`) on read.
- **Excel `.xlsx` (`buildXlsxBuffer` / `parseXlsxBuffer`)**: Pure-Node ZIP/OOXML parser & writer decompressing DEFLATE/STORED entries with ZIP-bomb size caps (`16 MB`), rejecting `.bin` / `vbaProject` macro payloads, parsing inline & shared strings while stripping `<f>` formula nodes cleanly, and writing spreadsheet-safe string-only `.xlsx` workbooks.
- **Batch Idempotency & Quota Enforcement**:
  - Phase 1 preview persists `student_import_batches` + row-level `student_import_rows` errors and duplicate warnings alongside plan `activeStudents` capacity check.
  - Phase 2 execution reserves quota atomically (`pg_advisory_xact_lock`), imports pending rows without auto-creating user passwords/logins, blocks restarting already `COMPLETED` batches (`409 IMPORT_ALREADY_COMPLETED`), and supports retrying `FAILED` rows safely.

## Authorized Private Exports (`exportAuthorizedStudents`)
- Enforces role permissions (`students.export`, plus `guardians.view` for `GUARDIAN_CONTACTS`), branch boundaries, and spreadsheet formula neutralization (`sanitizeSpreadsheetCell` prefixing leading `'`).
- Supports CSV, `.xlsx`, and `pdfkit` PDF outputs stored in private `exports/` storage and logged via `writeAuditEvent`.

# HRMS Bulk Import & Authorized Export Safeguards

- **CSV & `.xlsx` Import (`@arclivo/hrms/imports`)**: Reuses `@arclivo/students/imports` RFC-4180 CSV & pure-Node OOXML parsers without executing spreadsheet formulas or macros, preserving leading zeros on employee codes and phone numbers (`"00042"`).
- **Atomic Quota & Retry**: `processEmployeeImportBatch` checks `staff` and `teachers` limits via PostgreSQL advisory locks (`pg_advisory_xact_lock`) and supports retrying only failed rows (`?retry=1`) without duplicating previously imported employees or auto-issuing ERP logins.
- **Authorized Exports**: CSV, Excel, and PDF exports strip formula triggers (`'` prefix via `sanitizeSpreadsheetCell`), exclude salary unless the caller has `hr.compensation.view`, never include bank account numbers, archive to private VPS storage, and record audit logs.

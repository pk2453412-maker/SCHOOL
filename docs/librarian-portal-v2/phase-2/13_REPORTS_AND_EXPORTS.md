# 13 — Reports and Exports

## Workspace (`/portal/library/reports`, `GET /api/v1/school/library/reports`)
- Date-range and library filters (`libraryId`, `fromDate`, `toDate`).
- Real authoritative aggregations:
  - Total Titles, Total Copies, Available, On Loan, Reserved, Damaged, Under Repair, Lost, Withdrawn, Acquisition Cost.
  - Daily Circulation Trend (issued vs returned bars, latest 14 active days).
  - Category-wise copy distribution bars.
  - Popular titles ranked by loan count in range.
  - Member-type borrowing breakdown and quoted fines summary.

## Exports (`GET /api/v1/school/library/reports/export?format=csv|pdf&type=summary|categories|popular|circulation`)
- **CSV**: `buildLibraryCsvBuffer()` emits UTF-8 BOM (`\uFEFF`) so Microsoft Excel opens Hindi/Devanagari titles cleanly, and applies `neutralizeCsvCell()` against formula injection (`=`, `+`, `-`, `@`).
- **PDF**: `buildLibraryReportPdf()` uses installed `pdfkit` `0.17.2` with school header, applied date-range filter summary, KPI summary strip, paginated table rows, and clean dividers.
- Verified via `LibrarianPortalPhase2.test.ts` (valid `%PDF-`, UTF-8 BOM, Devanagari retention, formula neutralization).

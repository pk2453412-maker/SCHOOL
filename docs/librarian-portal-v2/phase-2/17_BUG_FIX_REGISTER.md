# 17 — Bug Fix Register

| ID | Module | Expected | Actual | Severity | Fix | Retest |
|---|---|---|---|---|---|---|
| LIB-P2-01 | `LibrarianDashboardView.tsx` | `due-today` attention item routes to `/portal/library/issue` while `overdue` routes to `/portal/library/overdue` | Bulk edit briefly redirected `due-today` to `/portal/library/overdue` | Low | Restored `due-today` link to `/portal/library/issue` | Verified in source; Vitest green |
| LIB-P2-02 | `LibrarianDashboardView.tsx` / Hindi | `Today's Desk Activity`, KPI sub-captions, and loan status pills translate in Hindi mode | Some micro-copy stayed English in Phase 1 Hindi screenshot | Low | Added keys to `LIBRARIAN_HINDI_LABELS` and wrapped them in `t(...)` | Verified by ESLint + Vitest |
| LIB-P2-03 | `LibrarianDashboardView.tsx` / 320px | Loan `Due <date>` and `Today's Desk Activity` labels stay readable at 320px | Truncated `Due 3 ...` and `Issued To...` | Low | Allowed metadata wrapping with `whitespace-nowrap` on due date & removed truncation on `<dt>` | Verified in source; ESLint/TS green |
| LIB-P2-04 | PDF artifact CLI check | Run `pdfkit` service standalone in Node | `server-only` threw when invoked via plain `tsx` | Low | Executed with `tsx --conditions=react-server` | `sample-barcodes-A4_3x8.pdf` (`3,868 bytes`, `%PDF-1.3`) generated & verified |
| LIB-P2-05 | `PortalLocaleProvider.tsx` (from P1 QA) | Saved `"hi"` language persists across Strict Mode reload | Mount `useEffect` overwrote `"hi"` with `"en"` | Medium | Persisted exclusively inside memoized `setLanguage` callback | Verified in P1 Hindi screenshot + Vitest |

# 08 — Phase 2 Handoff (Missing Real Features — Do Not Fabricate)

The following capabilities are **not yet implemented** in the backend or UI and must be delivered in Phases 2–4. Phase 1 intentionally omitted dead links or placeholder screens for them:

1. **Dedicated Categories CRUD Page**: `/api/v1/school/library/categories` exists in backend, but there is no dedicated management page yet.
2. **Shelves & Locations Manager**: `shelf` and `rack` are free-text fields on copies; structured shelf/zone management with occupancy view is needed.
3. **Barcode Label Sheet / PDF Printing**: Currently only browser plain-text `window.print()` exists in `LibraryPortalSections.tsx` (`copies` tab). Real printable Code-128 / QR label sheets are needed.
4. **Stock Verification / Audit Workflow**: No backend schema or UI for annual stock-taking, scan reconciliation, or missing-copy audit batches.
5. **Book Acquisition & Purchase Orders**: No vendor, requisition, PO, or receiving workflow.
6. **Digital Resources Catalog**: No e-books, PDFs, or digital lending entitlements.
7. **Lost & Damaged Incident / Write-Off Workflow**: Copy status supports `LOST`/`DAMAGED`/`UNDER_REPAIR`, but there is no structured incident log, replacement billing, or write-off approval workflow.
8. **Fine Payment Posting & Receipt Integration**: Overdue fines are currently returned only as an informational `fineQuote` quote. They are **not** posted as a fee invoice, accounting journal, or paid/outstanding balance.
9. **Dedicated Circulation Sub-Views**: Separate tabs/views for Active Loans, Overdue Follow-ups, Renewals, and full Loan History (with server-side pagination, search, and filters).
10. **Library Reports & Analytics**: Dedicated circulation trends, most-borrowed titles, overdue aging, and branch comparison exports.
11. **In-Portal Copy & Member Search Autocomplete**: `LibraryPortalSections.tsx` currently fetches up to `limit=100` into `<select>` dropdowns for issue/reservation; large libraries need server-backed search/typeahead pickers.
12. **Native Mobile App Experience**: Deferred to Phase 3 per roadmap.
13. **Library Sub-Page Theme Harmonization**: For librarian-only actors, `LibraryPortalSections.tsx` still renders its internal horizontal tab bar and generic `School operations / Library` header so School Admin compatibility stays intact. Phase 2 should conditionally suppress the duplicate header/tabs when mounted inside `LibrarianPortalShell`.

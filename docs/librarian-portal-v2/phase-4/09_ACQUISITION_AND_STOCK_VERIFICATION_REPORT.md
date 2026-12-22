# Acquisition and stock verification

An authenticated restricted runtime could save inventory-related audit events but received HTTP 500 when reading the history. The additive migration adds a bounded reader for two library actions under tenant context while leaving general audit reads restricted.

Both **stock verification** (preview, duplicate/unknown detection, confirmed reconciliation, and restricted history read) and **acquisition history + CSV preview** passed live against the isolated QA database (`arclivo_qa`) in `pnpm qa:mobile:integration --library-desk-only` (`artifacts/qa/mobile-v2-phase5-6/api-2026-12-21T06-11-39.286Z.json`).

In the Playwright 390 px visual sweep, `/portal/library/stock-verification` and `/portal/library/acquisition` both returned HTTP 200 with zero horizontal overflow. A minor spacing issue on the `Rack scope` / `Shelf scope` 2-column inputs at 390 px was logged as `LIB-17` and fixed in `LibraryStockVerificationView.tsx` (visual retest pending).

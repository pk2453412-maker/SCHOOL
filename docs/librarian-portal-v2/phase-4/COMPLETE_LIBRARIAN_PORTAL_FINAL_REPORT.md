# Consolidated Librarian Portal report

## Delivered and verified across Phases 1–4

The dedicated Arclivo Library Desk web portal provides 17 operational routes covering catalog and physical inventory, barcode label PDFs, circulation, reservations, quote-only fines, acquisition, stock verification, lost/damaged cases, and report exports through the existing ERP backend. The native Android/mobile workspace adds dedicated Librarian role routing, a 5-tab bar (`Home`, `Catalog`, `Scan`, `Loans`, `More`), camera and manual identifier lookup, official student ID verification, circulation confirmations and receipts, stock discrepancy review, notifications, and cleanly separated Employee Self-Service.

Live QA against the isolated PostgreSQL database (`arclivo_qa`), Playwright (all 17 routes at 390 px), independent ZXing Code 128 decoding (6/6 symbols), and Android emulator execution (`emulator-5554`, API 37) caught and fixed:
- `LIB-15` (P1): `markLibraryLoanLost` missing `returnedAt` (HTTP 500 from `library_loans_return_state_check`) plus missing `status: "RETURNED"` guards on daily/report return counts.
- `LIB-16` (P2): Hidden Librarian tabs jumping to `Home` on Android Back (fixed with `backBehavior="history"` plus balanced 2×2 Home quick actions).
- `LIB-17` (P3): `Rack scope` / `Shelf scope` inputs touching at 390 px on `/portal/library/stock-verification`.
- Previously resolved and freshly retested PASS: `LIB-04`, `LIB-06`, `LIB-07`, `LIB-08` (emulator), `LIB-11`, `LIB-12`, and `LIB-14`.

## Release decision

**NOT READY.** Core ERP workflows, 17/17 web routes, 159 automated tests (98 mobile + 61 web/core/white-label/notification/portal), barcode decoding, and Android emulator login/navigation passed. Production Next.js build and `apps/web tsc --noEmit` hit the host's 4 GB Node heap limit, and signed release APK, physical Android camera/torch, printed labels, physical iPhone Safari/PWA, concurrency stress tests, and posted finance ledger / dedicated digital-resource scope decisions remain outstanding.

See [Phase 4 final report](FINAL_PHASE_4_REPORT.md) and [Defect register](20_DEFECT_REGISTER.csv) for exact evidence and reproduction steps.

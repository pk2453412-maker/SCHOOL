# Reports and document exports

The report aggregation logic uses each event's timestamp (`issuedAt` for issues, `returnedAt` with `status === "RETURNED"` for returns). While fixing `LIB-15`, `status: "RETURNED"` guards were added to both `returnedToday` (`library.service.ts`) and `returnedInRange` (`library-phase2.service.ts`) so closed lost loans cannot inflate return totals.

Live verification in `pnpm qa:mobile:integration --library-desk-only` (`artifacts/qa/mobile-v2-phase5-6/api-2026-12-21T06-11-39.286Z.json`) passed **report counts plus actual PDF and CSV exports** against `arclivo_qa`. The unit suite also validates UTF-8 BOM, CSV formula neutralization, Hindi metadata, and PDF signature generation (`LibrarianPortalPhase2.test.ts`). `/portal/library/reports` rendered at `390/390 px` in Playwright with zero unnamed controls and zero API failures.

Physical printing and full multi-page Hindi typography inspection across printers remain NOT TESTED.

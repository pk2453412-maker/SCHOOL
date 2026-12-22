# Website visual QA

The route matrix contains 22 rows: 17 Librarian destinations plus 5 Employee Self-Service/shared account destinations. Playwright authenticated the fictional Librarian (`librarian@sunrise-demo.local`, `SPS-DEMO-001`) against the isolated QA server and rendered **all 17 Librarian routes** at a `390×844` mobile viewport (`artifacts/qa/librarian-phase4/browser-observations.json`).

- **All 17 routes returned HTTP 200** with zero redirects and zero Library API failures in the full sweep.
- **All 17 routes measured `viewportWidth: 390, scrollWidth: 390`**, confirming `LIB-12` (previous 685 px overflow on catalog and issue) is resolved.
- **224 visible interactive control candidates** were enumerated with **0 unnamed control candidates**.
- **Focused `--catalog-retest`** confirmed keyboard `Enter` navigation from `/portal/library/catalog` to `/portal/library/catalog/[titleId]` and rendered the `320×700` dark-mode Home screenshot (`mobile-web-home-320-dark-preference.png`). One transient HTTP `403` occurred on `/api/v1/school/library/overview` during `/portal/library/issue` while sibling requests returned `200`; logged as FLAKY.
- **Visual defect found and fixed (`LIB-17`):** On `/portal/library/stock-verification`, `Rack scope` and `Shelf scope` inputs inside `grid-cols-2` touched at 390 px. Updated `LibraryStockVerificationView.tsx` to `grid-cols-1 gap-3 sm:grid-cols-2` with `min-w-0 w-full` (visual reload retest pending).
- Note: the dark `N` circle in the bottom-left of dev-server screenshots is Next.js's development-mode indicator, not application UI.

Browser viewport emulation is not Safari or an installed iPhone test. Exhaustive execution of every individual control and assistive-technology screening remain outside this sweep.

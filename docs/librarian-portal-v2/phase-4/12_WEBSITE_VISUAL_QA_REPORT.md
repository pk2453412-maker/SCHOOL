# Website visual QA

The Playwright runner signs in with the fictional Librarian against the verified local QA origin and records authenticated routes, viewport width, layout width, screenshots and basic control candidates. It captures actual pages. Browser evidence is under `artifacts/qa/librarian-phase4/`, including `browser-observations.json`. Browser viewport emulation is not a Safari or installed iPhone test.

`03_WEBSITE_ROUTE_AND_CONTROL_MATRIX.csv` lists each discovered route and its source controls. Individual controls require execution evidence distinct from a screenshot.

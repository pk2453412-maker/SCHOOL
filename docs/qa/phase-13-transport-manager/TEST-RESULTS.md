# Phase 13 — Test results

## Automated checks run

| Check | Result | Scope / limitation |
| --- | --- | --- |
| Operations transport phase-10, complete transport, backend and Phase 13 dashboard suites | **4 files, 30 tests passed** | Synthetic unit/service mocks. Includes device binding/uniqueness, branch scope, latest GPS selection, driver availability, exact allocation totals, safety and capacity guards. Not PostgreSQL integration. |
| Mobile responsive transport suite | **1 file, 62 tests passed** | Includes stale-GPS marker regression and width/layout assertions. Not Android device runtime. |
| Mobile TypeScript check | **PASS** | Source type check only; no runtime proof. |
| Changed-file ESLint | **0 errors, 3 warnings** | Warnings are a map hook dependency and two unused imports; the lint config also prints a pages-directory lookup notice. |
| Web TypeScript check | **FAIL / unrelated diagnostics** | Diagnostics are in Support, Platform Support and Marketing/CRM source. The rerun reported no Transport Manager diagnostics. See final report for the affected areas. |
| Android emulator/device and PWA browser | **NOT TESTED** | No available authenticated runtime session. |
| Isolated PostgreSQL workflows | **BLOCKED** | No isolated DB fixture/session was available; production data was not used. |

## Added regression coverage

- Signed telemetry must match the target vehicle’s configured device.
- School-level duplicate tracker reference is rejected.
- Dashboard branch scope covers trip events, employee verification/leave and vehicle documents.
- GPS summary selects the latest event per visible vehicle.
- Available drivers excludes today’s assigned drivers and approved leave.
- Dashboard allocation count and per-route occupancy use database totals instead of the bounded preview list.
- In-progress vehicle with offline GPS uses a neutral marker.
- Vehicle GPS reference validation rejects reserved phone-location references.

The tests verify isolated contracts. They do not prove complete workflows, platform parity, physical GPS accuracy, document rendering, financial reconciliation or database persistence.

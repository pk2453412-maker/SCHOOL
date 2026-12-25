# Phase 13 — Transport Manager final report

## A. Portal coverage

- **15 functional areas** grouped from repository routes/screens; **6 website page routes**, **54 transport API handlers**, and **29 Android route files** (28 screens plus layout) found.
- PWA uses the shared website route tree; install/offline behavior was not tested.
- Individual buttons/actions and exhaustive feature totals were **not measured** because visibility depends on role and record state.
- Automated evidence: transport/backend/domain suites **4 files, 30 tests passed**; mobile responsive suite **1 file, 62 tests passed**. These are selective tests, not a count of every portal feature.
- Features tested/passed/failed/blocked cannot be assigned complete portal-wide totals. No full coverage claim is made.

## B. Platform status

| Platform | Tested | Passed | Failed | Blocked / not tested | Status |
| --- | --- | --- | --- | --- | --- |
| Website | Source/API, transport service tests, web typecheck | Transport-related regressions passed | Web typecheck has unrelated Support/Platform Support/Marketing errors | Authenticated browser, PostgreSQL workflows, documents and full CRUD | PARTIALLY VERIFIED |
| PWA | Shared web source and tests | Same shared transport regression coverage | Same web typecheck errors | Install, offline, push, responsive browser and authenticated workflows | PARTIALLY VERIFIED |
| Android | Mobile responsive suite and TypeScript check | 62 tests; mobile typecheck | None in these checks | Emulator/device, OS permissions, background location, files, print and runtime flows | PARTIALLY VERIFIED |

## C. Bug fixes

| Problem | Priority | Root cause | Fix applied | Retest |
| --- | --- | --- | --- | --- |
| Running-trip marker could imply live GPS while offline | P1 | Marker color followed trip status | Color follows GPS freshness; neutral gray when offline | PASS — regression |
| Shared GPS event limit could omit a vehicle’s latest ping | P1 | Fixed fleet-wide `take` window | Select each visible vehicle’s newest recorded timestamp | PASS — regression |
| Signed external ping not bound to target vehicle | P1 | Signature did not enforce configured vehicle device | Require configured `gpsDeviceRef` match | PASS — regression |
| One tracker reference could be reused in school | P1 | No school-scoped uniqueness check | Transaction lock and duplicate rejection | PASS — regression |
| Dashboard branch-linked records could cross scope | P1 | Some related queries were school-wide or under-filtered | Scope events, crew, leave, documents, enrollment and invoices | PASS — query regression; live DB authorization not run |
| Available driver total included busy crew | P2 | Count did not exclude today trip assignments or leave | Resolve roles and exclude busy/leave driver IDs | PASS — helper regression |
| Vehicle GPS reference absent from base registration path | P2 | Field was not consistently surfaced/persisted | Add bounded schema field, persistence, web/mobile display and uniqueness validation | PASS — API/domain assertions |
| Fleet assignment/route capacity dashboard undercounted above 250 preview rows | P1 | KPI was derived from limited allocation query | Use branch-scoped count and route group-by metrics | PASS — 375 synthetic allocation regression |

## D. Feature parity

| Feature | Website | PWA | Android | Status |
| --- | --- | --- | --- | --- |
| Fleet/vehicle screens | Present | Shared web | Present | PARTIALLY VERIFIED |
| Route/stop/allocation/trip screens | Present through six routes and embedded sections | Shared web | Dedicated screens | PARTIALLY VERIFIED |
| GPS/live map | Dashboard/trip sections | Shared web | Dedicated live-map | PARTIALLY VERIFIED; physical GPS blocked |
| Requests, emergencies, incidents, maintenance, fuel, expenses, fees, reports | Embedded sections and APIs | Shared web | Dedicated routes | Source discovered; end-to-end NOT TESTED |
| Offline/background/device features | Browser dependent | PWA dependent | OS dependent | NOT TESTED |

No website/PWA/Android missing feature was claimed as implemented based on route presence alone. Device-specific and provider-specific differences remain.

## E. GPS and trip verification

| Feature | Website | PWA | Android | Status |
| --- | --- | --- | --- | --- |
| Latest event per visible vehicle | Shared service | Shared service | Shared API dashboard | PASS — regression |
| Signed simulated telemetry and device binding | API | API | API | PASS — mocked service tests |
| Stale/offline marker state | Shared map data | Shared map data | Mobile map | PASS — mobile regression |
| Physical GPS, hardware tracker, route progress and ETA | Not run | Not run | Not run | BLOCKED / NOT TESTED |
| Trip start/complete passenger lifecycle | Guard tests only | Guard tests only | Guard tests only | PARTIALLY VERIFIED |
| Offline/reconnection/background behavior | Not run | Not run | Not run | NOT TESTED |

No simulated GPS result is presented as proof of actual physical-device tracking.

## F. Student transport verification

| Workflow | Expected | Actual | Issue | Status |
| --- | --- | --- | --- | --- |
| Assignment and capacity | Authorized assignment without over-capacity approval | Guard regression rejects over-capacity request | No DB fixture | PARTIALLY VERIFIED |
| Pickup, drop and reconciliation | Passenger/guardian state must reconcile before completion | Safety guard tests pass | No live synthetic trip | PARTIALLY VERIFIED |
| Parent notifications and vehicle replacement | Authorized portals synchronize | Not run | No test accounts | NOT TESTED |
| Branch dashboard student context | Only visible allocation-linked students | Query uses branch and selected IDs | Live DB comparison absent | PARTIALLY VERIFIED |

## G. Financial accuracy

| Calculation | Expected | Actual | Difference | Status |
| --- | --- | --- | --- | --- |
| Transport fees/outstanding | Match invoice statuses and minor units | Read-only summary query inspected | Not measured against DB | NOT TESTED end to end |
| Fuel/mileage | Match precision and valid odometer sequence | No controlled fixture | Not measured | NOT TESTED |
| Maintenance and total expenses | Match approved records and currency | Source discovered | Not measured | NOT TESTED |

No payment or financial mutation was made.

## H. Documents

| Document | Preview | Download | Print | Mobile | Status |
| --- | --- | --- | --- | --- | --- |
| Vehicle/driver documents | Not run | Not run | Not run | Vehicle document screen found | NOT TESTED |
| Route, passenger and trip sheets | Not run | Not run | Not run | Trip/report screens found | NOT TESTED |
| Transport cards, attendance, maintenance and expense reports | Not run | Not run | Not run | Report routes found | NOT TESTED |

## I. UI improvements

- Web vehicle registration and list surface the optional tracker reference.
- Android vehicle profile indicates whether a tracker reference is configured.
- Offline GPS no longer receives a “live” green marker solely because a trip is in progress.
- 62 automated mobile responsive tests passed. No before/after screenshot was available without authenticated browser/device runtime.

## J. Code changes

- Added GPS device reference validation/persistence and school-level duplicate binding protection.
- Bound signed tracker telemetry to the configured vehicle device.
- Replaced allocation preview-derived counts with branch-scoped database totals and exact per-route capacity counts.
- Scoped dashboard-linked records to visible vehicle, branch and crew IDs.
- Added per-vehicle latest-location selection and corrected available-driver calculation.
- Updated web vehicle form/table, Android vehicle profile, map marker logic and transport architecture docs.
- Added domain/service/mobile/dashboard regressions; no Phase 13 database migration was added.
- The working tree includes earlier user changes in other portals. They were preserved; nothing was staged, committed, pushed or deployed.

## K. Remaining issues and blockers

- No isolated PostgreSQL database/session: database persistence, tenant/RLS behavior, concurrent updates, cross-portal flows and financial totals remain unverified.
- No authenticated browser or installed PWA session: visual interactions, offline/install/push and exports remain unverified.
- No Android emulator/device: runtime, permissions, background GPS, camera/files, PDF and crash behavior remain unverified.
- No physical tracker or provider-specific protocol: real coordinates, freshness, network recovery, ETA and road routing remain unverified.
- Web typecheck is unsuccessful due to unrelated diagnostics in Support, Platform Support and Marketing/CRM files. The current run reported no Transport Manager diagnostics. These unrelated files were left untouched.
- No real student, guardian, driver, financial, location or production records were used.

## L. Final verdict

**PARTIALLY VERIFIED.** Transport domain/service regressions, latest GPS selection, branch scoping, device binding, driver availability and stale-map behavior have passing automated evidence. Website/PWA/Android authenticated workflows, isolated PostgreSQL persistence, physical GPS, document rendering and financial reconciliation remain blocked or untested. A successful subset of tests is not full portal completion.

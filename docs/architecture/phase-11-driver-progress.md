
# Phase 11 Driver mobile workspace

Phase 11 remains open. This report separates code that is available for review from workflows that still require integrated verification or implementation. App and database changes were made in the local checkout.

## Audit and website to mobile mapping

The transport portal exposes fleet, routes, assignments, daily trips, passenger events, and vehicle document metadata. Phase 10 also provides dispatch views for the fleet and live map. Its newer schema adds inspections, stop progress, transport fuel and expenses, emergency alerts, and additional passenger events. Phase 11 writes to those records and keeps a separate append-only trip record for the driver-specific manifest, attestations, clearance, and replay protection.

| Capability | Driver coverage | Status |
| --- | --- | --- |
| Assigned duties, trips, students, and vehicles | Signed-in employee link, tenant, branch, trip date, and direction. Current and upcoming duties and recent closed-trip history | IMPLEMENTED BUT UNVERIFIED in an authenticated database |
| Vehicle details and documents | Vehicle identity, odometer, and authorized document validity metadata. Employee documents link to existing private self-service | PARTIALLY IMPLEMENTED. Vehicle document preview remains open |
| Employee attendance and leave | More links to existing employee workflows. No employee records are created by trip status | PARTIALLY IMPLEMENTED. Driver check-in and attendance correction still need walkthroughs |
| Duty acknowledgement | Persists as an audited trip action | IMPLEMENTED BUT UNVERIFIED in an authenticated database |
| Readiness and start | Driver records inspection results and starting odometer. Authorized dispatch approves the most recent passing inspection for the assigned vehicle. First departure freezes the passenger and stop manifest | PARTIALLY IMPLEMENTED. School-specific checklist administration and supporting photos remain open |
| Route and next stop | Ordered stop progress, schematic stop map on Android, and external Google Maps driving directions | PARTIALLY IMPLEMENTED. Map uses assigned points. Native voice and external navigation depend on the installed provider |
| Live GPS | Visible opt-in sharing during an active assignment. GPS is accepted by the tracking backend only within the trip window | IMPLEMENTED BUT UNVERIFIED on physical devices |
| Android background GPS | Expo Location foreground service with visible system notification for authorized navigation. Reopening after a terminated process requires a fresh user start | IMPLEMENTED BUT UNVERIFIED on physical devices |
| iPhone PWA | Driver transport entry leads to responsive Home, Route, Trip, Students, and More. Foreground GPS stops when the page is hidden | PARTIALLY IMPLEMENTED. PWA camera, protected draft persistence, and device install remain open |
| Pickup and QR attendance | Open assigned stop required. Android camera reads existing school ID card references and requires passenger confirmation before attendance | IMPLEMENTED BUT UNVERIFIED with a physical camera and database |
| Morning school arrival | Driver confirms school arrival after assigned stops and records receipt individually | IMPLEMENTED BUT UNVERIFIED in an authenticated database |
| Afternoon boarding and drop | School boarding and absence are separate records. A drop stop may open after school attendance is complete | IMPLEMENTED BUT UNVERIFIED in an authenticated database |
| Guardian verification and handover | Dispatch verifies an active authorized relationship at the current stop. The driver confirms the visible recipient and physical handover. The server rechecks authorization before committing | IMPLEMENTED BUT UNVERIFIED in an authenticated database. School PIN or OTP workflows remain open |
| Guardian unavailable | Records a hold and creates a dispatch alert. A new staff verification is required before handover | PARTIALLY IMPLEMENTED. Escalation and return-to-school resolution need school procedure integration |
| Passenger reconciliation and final clearance | Passenger identities, onboard states, stop progress, outstanding exceptions, ending odometer, empty vehicle check, and dispatch approval | IMPLEMENTED AND VERIFIED in focused unit and service tests for reconciliation guards. Complete trip lifecycle testing remains open |
| Delay, vehicle issues, breakdown | Audited delay, resume, issue report, and breakdown alert. Resume retains the original departure | PARTIALLY IMPLEMENTED. Maintenance work-order dispatch and vehicle substitution scenarios remain open |
| Emergency SOS | Saves a dispatch alert with the last permitted location when available. Retry deduplicates the dispatch record | IMPLEMENTED AND VERIFIED in service tests for persistence calls and retry logic. External delivery and acknowledgement behavior remain open |
| Fuel and expenses | Driver submissions create pending Phase 10 fuel and expense records. Driver does not approve or post financial entries | PARTIALLY IMPLEMENTED. Receipt uploads and approval walkthroughs remain open |
| Offline | Android can protect one draft for fuel, issue, or expense when school policy allows. Retry uses the same request key. Logout purges the draft | PARTIALLY IMPLEMENTED. Offline attendance, stop sync, and multi-record queue remain open |
| Bilingual layout and themes | Android reuses shared theme and school branding. Driver labels and the PWA locale switch cover the main flows | PARTIALLY IMPLEMENTED. Complete translation, device accessibility, and active trip interruption checks remain open |
| Parent and manager synchronization | School/event progress appears in shared transport records. Parent location availability is limited to eligible active trips | PARTIALLY IMPLEMENTED. Parent notification delivery and cross-role integration need isolated end-to-end tests |
| Android distribution and iPhone installation | Existing Android package and school PWA distribution kept | BLOCKED for release verification until APK and physical-device runs finish |

## API and migration

- `GET /api/v1/school/transport/driver` returns assignment-scoped duties, related vehicle and route details, document metadata, and history.
- `GET /api/v1/school/transport/driver/trips/{tripId}/operations` returns trip progress. Dispatch uses the manager view after authorization.
- `POST /api/v1/school/transport/driver/trips/{tripId}/operations` validates and appends inspections, manifest workflow actions, approvals, and operational reports.
- `PATCH /api/v1/school/transport/driver/trips/{tripId}/status` handles driver start, delay, resume, and final closure under a trip row lock.
- `POST /api/v1/school/transport/driver/trips/{tripId}/student-card` resolves an active school identity reference within the open stop. Attendance uses the existing trip passenger route and is validated again on submission.
- `POST /api/v1/school/transport/driver/trips/{tripId}/location` accepts a recent location sample only for an active eligible assignment. Driver ingestion requires `TRANSPORT_DRIVER_GPS_ENABLED=true` on a server approved for this use.
- The additive migration `20270502000100_driver_trip_operations` follows the Phase 10 transport migration. The records table uses school row-level security, a composite trip foreign key, and a unique operation key. Passenger-affecting writes use authenticated tenant transactions.

Android distribution needs a native rebuild for Expo Location and Task Manager. Android may retain foreground service updates during navigation only with the selected runtime permission and visible notification. iPhone PWA location uses browser foreground geolocation. External turn-by-turn directions are handed to Google Maps with the stop coordinates alone. See [Expo Location](https://docs.expo.dev/versions/latest/sdk/location/) and [Google Maps URLs](https://developers.google.com/maps/documentation/urls/get-started).

## Verification and completion gates

- Prisma schema validation passed. Prisma client generation did not complete on this machine in the recorded attempts. The migration has not been applied to an isolated database in this run.
- The Phase 11 workflow and reconciliation suites, mocked server service suite, and existing Phase 10 operations suite passed 60 total tests. These checks cover pure rules and service calls. They do not exercise an authenticated database, real guardian identities, GPS devices, or delivery channels.
- Android Gradle offline assembly reached plugin resolution and stopped because the Foojay resolver plugin was unavailable in the cache. Java is installed. The standard Android SDK location was not present during the check.
- Full coverage of 170 automated checks, 45 authorized end-to-end workflows, mobile APK installation, iPhone PWA installation, and physical GPS and emergency channel validation remains open.
- No release-ready completion percentage is reported. A verified total would require evidence across the full brief and its release gates.

## Main changed areas

- Driver screens and navigation in `apps/mobile/app/(roles)`, with operational forms, scanner, tracking, and drafts in `apps/mobile/src/features/driver`.
- Transport Manager trip review, shared transport map, mobile workspace routing and session storage.
- PWA driver workspace at `/portal/transport/driver` and authenticated transport API routes.
- Trip workflow and telemetry services, existing parent tracking lookups, transport domain rules, and additive Prisma migration.
- Targeted operations and service tests, plus a Chromium fixture runner for the responsive Driver web workspace.

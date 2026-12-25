# Phase 14 — Driver feature inventory

Scope: Transport Driver only. This inventory comes from route, component, API, service, schema, and test source review. No authenticated production or QA session was available, so route discovery is verified from code rather than a live menu.

## Entry points

| Platform | Entry                                                                     | Implementation                                                                            |
| -------- | ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Website  | `/portal/transport/driver`                                                | `apps/web/src/features/operations/DriverWebWorkspace.tsx`                                 |
| PWA      | Same responsive route when installed/opened as a PWA                      | Same workspace plus `DriverWebExtendedPanels.tsx`; browser geolocation is foreground only |
| Android  | 21 Expo Router files named `driver*.tsx` under `apps/mobile/app/(roles)/` | `apps/mobile/src/features/driver/`                                                        |

Android route files: driver, route, trip, students, more, workspace, vehicle, documents, attendance, duty, fuel, history, incidents, emergency, communication, notifications, settings, safety, lost-found, offline-queue, and support.

## Driver module groups

1. Dashboard, school/branch context, profile identity, duty summary, and quick actions.
2. Assigned vehicle and vehicle details/documents.
3. Assigned routes, ordered stops, map, ETA/deviation cues, and external navigation.
4. Daily trips, trip selection, trip history, and trip detail.
5. Pre-trip checklist, odometer, start, delay, final inspection, reconciliation, and completion.
6. Passenger roster, search/filter, pickup/drop records, absences, and guardian handover.
7. Foreground GPS, Android background location, permission state, and location freshness.
8. Driver attendance, duty change/leave request, profile correction, and documents.
9. Fuel, odometer, expenses, breakdown/issue, incidents, and SOS.
10. Safety training, lost and found, communication, notices, notifications, support, offline queue, settings, and logout.

The trip-operation schema contains 19 typed record kinds: duty acknowledgement, precheck and approval, stop arrival/completion, school arrival/receipt, campus boarding/absence, guardian approval/handover/hold, final inspection/approval, issue, breakdown, SOS, fuel, and expense.

## API and data paths

Driver-facing route patterns include workspace, profile, documents/files, attendance, odometer, communication, notifications/read, safety training, lost-and-found, duty change, trip operations/status/delay/location, and student-card resolution. Data is tenant-scoped through the signed-in employee link and existing PostgreSQL transport records. No schema migration was needed for Phase 14.

Key code: `apps/web/src/server/operations/driver-workflow.service.ts`, `transport.service.ts`, `driver-extended.service.ts`, `apps/web/src/server/workspace/parent-portal.service.ts`, `apps/web/src/server/mobile/mobile-dashboards.service.ts`, and `apps/mobile/src/features/driver/`.

## Existing automated coverage reviewed

- Driver backend regression suite: `tests/qa/driver-workflow.service.test.ts`.
- Driver mobile workflow suite: `apps/mobile/tests/phase11-driver-workspace.test.tsx`.
- Driver backend integration-oriented suite: `tests/qa/phase11-driver-backend.test.ts`.
- Existing transport dashboard suite: `tests/qa/phase13-transport-dashboard.test.ts`.
- Phase 14 pure rules: `apps/mobile/tests/phase14-driver-workflows.test.ts`.

Live login, real database fixture comparison, physical GPS, and actual pickup/drop actions were not run.

# 01 — Transport Manager Website Audit & Permission Matrix (Phase 10)

## Actual Role Identifiers & Scope
Audited directly from `packages/permissions/src/registry/role-registry.ts:2138-2169`, `apps/web/src/features/operations/TransportPortalSections.tsx`, `apps/web/src/server/operations/transport.service.ts`, and `packages/operations/src/transport/index.ts`:
- **Primary Role Key:** `TRANSPORT_MANAGER` (`Transport Manager`, `scope: BRANCH` / school-assigned branches)
- **Driver / Conductor Roles (Phase 11 — Preserved Separate):** `TRANSPORT_DRIVER` (`DRIVER` / `Driver` / `Transport Driver`) and `BUS_ATTENDANT` (`Bus Attendant`) retain `transport.view` + `transport.record_attendance` only and remain isolated on `/(roles)/driver` so Phase 11 is not conflated or started here.
- **Workspace Location:** Dedicated 5-tab `/(transport)` workspace inside existing shared school-branded app (`apps/mobile`) + `/(roles)/transport` redirect. **No separate Transport Manager APK.**

## Exact Server Permissions Matrix (`TRANSPORT_MANAGER`)
| Capability / Domain | Granted to `TRANSPORT_MANAGER` | Denied / Restricted / Guarded |
| --- | --- | --- |
| Workspace & Core | `school.dashboard.view`, `school.workspace.switch_branch`, `school.calendar.view`, `school.tasks.view`, `school.search.use`, `school.notifications.view`, `school.notifications.manage_preferences`, `school.view` | Platform admin, school billing/plan changes |
| Vehicles & Lifecycle | `transport.view`, `transport.manage_vehicles` | Assigning `UNDER_MAINTENANCE`, `OUT_OF_SERVICE`, or `RETIRED` vehicles to routes/trips |
| Documents & Compliance | `transport.manage_documents` | Auto-marking uploaded documents verified without review; employee HR document replacement outside permission |
| Routes & Stops | `transport.manage_routes` | Silently mutating historical route versions or in-progress trips |
| Drivers & Attendants | `transport.manage_drivers` | Creating duplicate Employee identities, accessing bank/salary payroll fields, overlapping trip duty assignments or approved leave conflicts |
| Student Allocations & Capacity | `transport.assign_students` | Exceeding `passengerCapacity` (`FOR UPDATE` row lock + `assertTransportCapacity`); accessing student academic marks/family secrets |
| Trips & Bus Attendance | `transport.manage_trips`, `transport.record_attendance` | Marking classroom attendance; auto-creating bus drop events when Phase 09 Early Departure (`StudentPickupRelease.status === "RELEASED"`) already released child at reception |
| Fuel & Maintenance | `transport.manage_fuel`, `transport.manage_maintenance` | Creating duplicate accounting payment ledgers (`ExpenseRecord` uses `PENDING_APPROVAL`/`SUBMITTED` + Accountant approval when `ExpenseCategory` exists) |
| Reports & Export | `transport.export` | Accessing unrelated `/api/v1/school/reports` school-wide HR/exam exports (`reports.view` omitted on pure `TRANSPORT_MANAGER`) |

## Connected ERP Portal & Database Schema Surfaces
- **PostgreSQL Prisma Models (`packages/database/prisma/schema.prisma`):**
  - `TransportVehicle`, `TransportVehicleDocument`, `TransportRoute`, `TransportStop`, `TransportRouteStop`, `StudentTransportAllocation`, `TransportTrip`, `TransportTripEvent`, `VehicleLocationEvent`
  - Connected Existing Models: `Employee`, `EmployeeDailyAttendance`, `LeaveApplication`, `EmployeeDocument`, `Student`, `StudentEnrollment`, `StudentPickupRelease`, `ExpenseCategory`, `ExpenseRecord`, `FeeStructureItem`, `StudentFeeInvoice`, `PortalServiceRequest`, `CommunicationConversation`, `AuditLog`
- **Parent & Student Read Contracts:** `getVerifiedGuardianTransportAndHostel()` (`parent-portal.service.ts:1764`) and `getStudentLibraryAndTransportOverview()` (`mobile-dashboards.service.ts:374`) consume `StudentTransportAllocation`, `TransportRoute`, `TransportTrip`, `TransportTripEvent`, and `VehicleLocationEvent` (`expiresAt > now`).

## Backend-Absent / Hardware-Dependent Items (`NOT_IN_EXISTING_BACKEND`, Never Fabricated)
1. **External Live GPS Hardware Vendor & Paid Map SDK Keys:** `VehicleLocationEvent` + `verifyTrackingEvent()` HMAC verifier exist in PostgreSQL & `@arclivo/operations/transport`, while live vendor webhook/hardware devices & paid map keys are not configured by default. Live Map therefore displays `LIVE` / `STALE` / `OFFLINE` / `NOT_CONFIGURED` / `UNAVAILABLE` honestly from real DB timestamps and coordinates without simulated vehicle motion or fake ETAs.
2. **Standalone `FuelLog` Quantity/km-per-Litre Schema:** `ExpenseRecord` captures monetary fuel/maintenance expense submissions under accounting approval, while dedicated per-fill litre/station tables do not exist in `schema.prisma`; mileage (`km/L`) is withheld honestly whenever odometer/fuel quantity inputs are unavailable.
3. **Standalone Breakdown SOS Hardware / Emergency Broadcast Gateway:** Emergency alerts, breakdowns, and route deviation acknowledgements operate on real `TransportTripEvent` (`EXCEPTION`), trip `DELAYED`/`CANCELLED` states, `PortalServiceRequest`, and `AuditLog` rather than contacting external 911/SMS gateways during dev/QA.
4. **Native Printer PDF Export (`expo-print` absent):** Mobile operational reports support interactive filters and verified CSV export via native `Share`; native binary print spooling requires `expo-print`.

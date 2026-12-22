# 03 — GPS Telemetry, Capacity Concurrency & Connected ERP Workflows (Phase 10)

## 1. Live GPS Telemetry & Honest Freshness States
- **Existing Foundation Reused:** `VehicleLocationEvent` (`schema.prisma:13608`) + HMAC SHA-256 `verifyTrackingEvent()` (`packages/operations/src/transport/index.ts`).
- **New Endpoint Connected:** `POST /api/v1/school/transport/telemetry` (`recordVerifiedVehicleLocation()` in `transport.service.ts`) — requires `TRANSPORT_TELEMETRY_SECRET` env var (returns explicit `503 TELEMETRY_PROVIDER_NOT_CONFIGURED` when absent; never fakes device ingestion!), validates signature & replay nonce hash (`409 DUPLICATE_TELEMETRY_NONCE`), and sets `expiresAt = recordedAt + 5m`.
- **Freshness Classification (`classifyVehicleLocationStatus()`):**
  - `LIVE`: `expiresAt > now` with real `freshnessSeconds`
  - `STALE`: event exists but `expiresAt <= now`
  - `OFFLINE`: `TRANSPORT_TELEMETRY_SECRET` configured but zero location events received
  - `NOT_CONFIGURED`: `TRANSPORT_TELEMETRY_SECRET` missing
- **Mobile UI (`/(transport)/live-map.tsx`):** Map & List toggle displaying route stop coordinates (`TransportStop.latitude`/`longitude`) + verified `VehicleLocationEvent` positions + explicit GPS status notice without simulated bus movement or fabricated ETAs.

## 2. Transactional Last-Seat Capacity & Replacement Vehicle Safety
- **Last-Seat Concurrency:** `allocateTransportStudent()` locks the assigned `TransportVehicle` row (`SELECT ... FOR UPDATE`) before counting active overlapping allocations (`assertTransportCapacity()`), ensuring two concurrent requests for the final seat never both succeed.
- **Route Vehicle Replacement (`PATCH /api/v1/school/transport/routes/[routeId]/replace-vehicle`):** Locks both active `TransportRoute` and replacement `TransportVehicle` `FOR UPDATE`, rejects non-schedulable vehicles (`UNDER_MAINTENANCE`, `OUT_OF_SERVICE`, `RETIRED`), and rejects smaller vehicles where `newVehicleCapacity < currentActiveAllocations` (`409 TRANSPORT_CAPACITY_EXCEEDED`).
- **Vehicle Capacity Edit Guard (`PATCH /api/v1/school/transport/vehicles/[vehicleId]`):** Prevents shrinking `passengerCapacity` below active allocations on assigned routes and prevents moving vehicles with an `IN_PROGRESS` trip out of active service.

## 3. Connected ERP Integrations
- **Phase 09 Receptionist Early Departure Sync:** `getMobileTransportManagerDashboard()` queries `StudentPickupRelease` (`status = "RELEASED"`, today) and surfaces `earlyDepartureReleasedAt` inside `/(transport)/trips` passenger manifests. On an `IN_PROGRESS` afternoon drop trip, `Dropped` is disabled and `"Early Departure Released"` badge is shown so bus staff never record fake drop attendance after reception handover.
- **Phase 11 Driver Role Preservation:** `TRANSPORT_DRIVER`, `DRIVER`, and `BUS_ATTENDANT` remain cleanly isolated on `/(roles)/driver` (`TRANSPORT_MANAGER` routes on `/(transport)`). Overlapping trip assignments and approved HR leave conflicts are detected via `detectDriverDutyOverlap()` and `LeaveApplication`.
- **Accounting Expense Sync (No Duplicate Ledger):** `POST /api/v1/school/transport/expenses` creates `ExpenseRecord` (`status = "PENDING_APPROVAL"`, `sourceModule = "TRANSPORT_FUEL" | "TRANSPORT_MAINTENANCE"`) with 1 `PENDING` `ExpenseApproval` step when accounting `ExpenseCategory` is configured, returning `409 EXPENSE_ACCOUNTING_NOT_CONFIGURED` otherwise.
- **Parent & Student Apps:** Both consume the same PostgreSQL `TransportRoute`, `TransportTrip`, `TransportTripEvent`, `StudentTransportAllocation`, and `VehicleLocationEvent` tables (`expiresAt > now`).

## 4. 40 Connected Test Scenarios Ledger
- **Unit & Component Verified (`PASS` in isolated mocked React DOM / `@arclivo/operations` Vitest):**
  - Scenarios `01, 03, 04 (schema/UI), 05 (UI verify), 06 (overlap/leave), 08 (route UI), 11 (capacity math), 12 (replacement math/schema), 15 (GPS freshness), 16 (stale GPS), 17 (NOT_CONFIGURED GPS), 24 (Early Departure lock UI), 28 (confidentiality UI), 30 (expense schema/UI), 33 (read-only fee UI), 36 (CSV UI), 39 (EN/HI & Light/Dark UI), 40 (role isolation & Driver preservation)`.
- **Live PostgreSQL & Device E2E Scenarios (`BLOCKED / NOT TESTED` due to `DOCKER_EXIT=1`, port `55432` closed):**
  - Scenarios `02, 04 (DB persist), 05 (DB file upload), 07, 09, 10, 11 (live DB race), 12 (live DB swap), 13, 14, 18, 19, 20, 21, 22, 23, 25, 26, 27, 29, 31, 32, 34, 35, 37, 38`.

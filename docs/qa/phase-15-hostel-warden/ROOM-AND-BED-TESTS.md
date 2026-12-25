# Phase 15 — Room and Bed Management Tests

## 1. Automated Verification Executed

1. **Bed Allocation Status Guard (Backend Service)**
   - File: `tests/qa/phase12-hostel-backend.test.ts`
   - Case: `blocks bed allocation for UNDER_MAINTENANCE and OUT_OF_SERVICE database bed statuses`
   - Result: **PASS** — Server rejects allocation with `"unavailable or reserved"` (`BED_UNAVAILABLE`) for `"UNDER_MAINTENANCE"`, `"OUT_OF_SERVICE"`, and `"RESERVED"` and does not write to `hostelAllocation.create`.
2. **Occupied Bed Status Mutation Prevention (Backend Service)**
   - File: `tests/qa/phase12-hostel-backend.test.ts`
   - Case: `prevents marking an occupied bed available`
   - Result: **PASS** — Rejects setting an `OCCUPIED` bed directly to `AVAILABLE` while active allocation exists.
3. **Floor Update & Room Update Validation (Backend Service)**
   - File: `tests/qa/phase12-hostel-backend.test.ts`
   - Cases: `supports authorized floor-update and room-update configuration safely`, `blocks room occupancy reduction below currently active residents`
   - Result: **PASS** — Updates room capacity/amenities safely when valid, and blocks reducing `approvedOccupancy` below active resident count.
4. **Occupancy Count Invariants (Shared Domain)**
   - File: `packages/operations/tests/hostel-workspace.test.ts`
   - Case: `counts reservations, under maintenance, and out-of-service beds accurately`
   - Result: **PASS** — Verified `UNDER_MAINTENANCE` increments `unavailable` (`1`), `OUT_OF_SERVICE` increments `inactive` (`1`), and occupancy percentage calculates accurately.
5. **Mobile Visual Grid & Allocation Filtering (Mobile UI)**
   - File: `apps/mobile/tests/phase12-hostel-workspace.test.tsx`
   - Case: `displays UNDER_MAINTENANCE beds cleanly and blocks non-ACTIVE rooms during allocation`
   - Result: **PASS** — Bed `B99` (`UNDER_MAINTENANCE`) displays readable `"Under maintenance"` status badge; Room `999` (`UNDER_MAINTENANCE`) is excluded from the `"Select available room"` picker in `HostelAdmissionsScreen`.

## 2. Concurrency & Live PostgreSQL Verification

- Source check in `apps/web/src/server/operations/hostel.service.ts` lines 346–420 confirms `allocateHostelBed()` executes `SELECT ... FOR UPDATE` on `students` and `hostel_beds` inside a transaction before calling `assertBedAllocationAvailable()`.
- **Status vs Live DB:** Live PostgreSQL concurrent lock contention test is `BLOCKED` (Docker daemon unavailable / no running PostgreSQL server on QA host).

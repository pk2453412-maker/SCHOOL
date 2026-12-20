# Phase 3 — Transport, Library & Hostel Report

- **Conditional Navigation**: `resolveParentShellContext()` (`parent-navigation.service.ts`) queries `studentTransportAllocation`, `hostelAllocation`, and `libraryMember` sequentially inside `withTenantTransaction`. `resolveParentNavigationGroups()` hides Transport, Library, and Hostel whenever the active child does not hold an active allocation/membership.
- **Transport (`/portal/parent/transport`)**: Displays assigned route, vehicle, pickup/drop-off stops & timings, trip status, recent events, route/stop change request link, and **honest live GPS availability** (never simulates moving buses).
- **Library (`/portal/parent/library`)**: Displays active loans, returned history, overdue status, quoted fines, and real renewal workflow (`POST /api/v1/school/self-service/parent/library/loans/[loanId]/renew`).
- **Hostel (`/portal/parent/hostel`)**: Displays hostel name, building, room, bed, leave history, and real leave request form (`POST /api/v1/school/self-service/parent/hostel/leave`).
- **Tests**: `packages/library/tests/library-core.test.ts` (6/6 PASS) + `ParentPortalV2.test.ts` conditional gating checks (5/5 PASS).

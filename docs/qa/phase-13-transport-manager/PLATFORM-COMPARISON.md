# Phase 13 — Platform comparison

| Module / feature | Website | PWA | Android | Expected support | Issue / fix / retest |
| --- | --- | --- | --- | --- | --- |
| Dashboard and control center | Present at `/portal/transport` | Same web route and code | Native dashboard and fleet routes | Shared data and role permissions | Branch-scoped dashboard joins and driver availability corrected; service regression PASS; runtime PARTIALLY VERIFIED |
| Vehicle and fleet | Present at `/vehicles` and embedded sections | Same web implementation | `vehicles`, `fleet` | Create/view/update and operational status | GPS device reference is now visible and submitted on web; existing Android form keeps it; API schema/service regressions PASS |
| Vehicle documents | Embedded website sections | Same web implementation | `vehicle-docs` | Document workflows allowed by role | Routes/API present; upload/preview/download not exercised; NOT TESTED end to end |
| Driver / conductor | `/driver` | Same web implementation | `drivers`, `conductors`, `driver-attendance` | Existing employee-linked workflows | Source routes present; HR-to-transport synchronization not run; PARTIALLY VERIFIED |
| Routes / stops | `/routes` | Same web implementation | `routes`, `stops` | Manage configured routes/stops | Source routes and API handlers present; live map geometry and reorder workflow not exercised |
| Student allocation / requests | `/allocations` | Same web implementation | `allocations`, `requests` | Permission-gated allocation/request operations | Backend capacity and approval regression exists in prior transport suite; database workflow not run |
| Trips / pickup / drop | `/trips` | Same web implementation | `trips` | Schedule and record passenger events | Trip guardrail tests pass; authenticated passenger lifecycle not run |
| GPS / live map | Dashboard and trip sections | Same web implementation | `live-map` | Never present stale location as current | Latest event now selected per visible vehicle; stale running-trip marker is gray; automated regression PASS |
| Emergency / incident | Embedded sections | Same web implementation | `emergency`, `incidents`, `events` | Preserve existing permissions and notification controls | No real alert sent; workflows not run end to end |
| Maintenance / fuel / expenses / fees | Embedded sections | Same web implementation | Dedicated routes | Preserve finance approval and read-only fee limits | API and tests discovered; no synthetic PostgreSQL records to compare calculations |
| Reports / notifications / settings | Embedded sections | Same web implementation | Dedicated routes | Platform-appropriate layout | No authenticated report/export/download workflow exercised |

PWA support is represented by the shared web application; this establishes source parity only. Installability, offline behavior, push notifications, browser storage, and device-specific map behavior were not tested. Android route coverage does not prove end-to-end parity or runtime correctness. No missing platform feature was marked implemented without evidence.

## Remaining platform differences

- Native Android uses dedicated screen routes and mobile controls; the PWA shares responsive web components.
- OS location, camera, gallery, file picker, background tracking, print, and offline behavior depend on device/browser capabilities and remain unverified.
- External tracker hardware is configuration-based only; a provider-specific adapter/protocol is not established by this repository evidence.

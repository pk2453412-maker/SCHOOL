# Transport workspace

Implemented in `apps/mobile/src/features/operations/transport-desk.tsx`.

## Connected endpoints

- `GET /api/v1/school/transport/vehicles`
- `GET /api/v1/school/transport/routes` (includes ordered stops)
- `GET /api/v1/school/transport/allocations`
- `GET /api/v1/school/transport/trips`
- `PATCH /api/v1/school/transport/trips/{tripId}/status`
- `POST /api/v1/school/transport/trips/{tripId}/passengers`
- `POST /api/v1/school/transport/allocations`
- `POST /api/v1/school/transport/allocations/{allocationId}/cancel`
- `GET /api/v1/school/students` for allocation student search

## Behavior

- Overview shows vehicles, routes, active assigned students, and seat capacity.
- Route detail lists stops and timings.
- Trips advance `SCHEDULED → READY → IN_PROGRESS → COMPLETED` only for `transport.manage_trips`.
- Passenger events (`BOARDED`, `DROPPED`, `PICKUP_ABSENT`) post to the trip roster.
- Allocation chooses student, route, pickup/drop stop; backend validates session enrollment, branch, capacity, and stop membership.

## Privacy and tracking

Live GPS markers are not rendered. The screen states that live tracking appears only when an authorized tracking service is configured.

## Remaining

Vehicle/route creation forms, driver directory, connected capacity evidence, and authorized live tracking.

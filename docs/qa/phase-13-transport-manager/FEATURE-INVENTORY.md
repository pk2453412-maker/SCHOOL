# Phase 13 — Transport Manager feature inventory

## Discovery scope

Repository inspection found 6 dedicated website page routes under `/portal/transport`, 54 Transport API route handlers, and 29 Android route files (28 screens plus the group layout). The PWA uses the same web route tree and components; no separate PWA transport route implementation was found. The dashboard/control center is one page with embedded sections, not a separate route. Route presence confirms discoverability in source only, not runtime behavior.

## Functional areas discovered

| Area | Website | PWA | Android | Backend/source evidence |
| --- | --- | --- | --- | --- |
| Dashboard and control center | `/portal/transport` | Shared web route | `index`, `fleet`, `more` | Mobile dashboard service, dashboard enricher |
| Fleet and vehicles | `/vehicles` | Shared web route | `vehicles`, `fleet` | `/vehicles`, vehicle service and schemas |
| Vehicle documents | Shared dashboard/vehicle sections | Shared web route | `vehicle-docs` | vehicle-documents API and private file services |
| Driver profiles and duties | `/driver` | Shared web route | `drivers`, `driver-attendance`, `my-workspace` | staff, driver, attendance, profile and duty APIs |
| Conductors and attendants | `/driver` sections | Shared web route | `conductors` | staff and trip assignment APIs |
| Routes and stops | `/routes` | Shared web route | `routes`, `stops` | routes, route-stops and stops APIs |
| Allocations and student requests | `/allocations` | Shared web route | `allocations`, `requests` | allocation, request and cancellation APIs |
| Trips and passenger operations | `/trips` | Shared web route | `trips` | trip status, checklist, passenger, stop-progress and reconciliation APIs |
| GPS and map | Dashboard/trip sections | Shared web route | `live-map` | telemetry and driver location APIs; map component |
| Complaints and communication | Embedded sections | Shared web route | `complaints-alerts`, `communication` | complaint and communication APIs |
| Emergencies and incidents | Embedded sections | Shared web route | `emergency`, `incidents`, `events` | emergencies and incident APIs |
| Maintenance and fuel | Embedded sections | Shared web route | `maintenance`, `maintenance-fuel`, `fuel` | maintenance and fuel-log APIs |
| Expenses and fees | Embedded sections | Shared web route | `expenses`, `fees` | expenses and fees APIs; finance permissions remain separate |
| Reports and notifications | Embedded sections | Shared web route | `reports`, `notifications` | reports and notification APIs |
| Settings and employee self-service | Shared portal areas | Shared web route | `settings`, `my-workspace` | role/permission-gated profile and workspace services |

The Android route inventory also includes `allocations`, `communication`, `complaints-alerts`, `conductors`, `driver-attendance`, `drivers`, `emergency`, `events`, `expenses`, `fees`, `fleet`, `fuel`, `incidents`, `index`, `live-map`, `maintenance-fuel`, `maintenance`, `more`, `my-workspace`, `notifications`, `reports`, `requests`, `routes`, `settings`, `stops`, `trips`, `vehicle-docs`, and `vehicles`.

## Shared dependencies and boundaries

- PostgreSQL/Prisma models include vehicles, routes/stops, allocations, trips/events, location events, vehicle documents, fuel, maintenance, expenses, incidents, emergencies, complaints, and requests.
- Vehicle GPS can use consent-based driver phone location sharing. External telemetry requires a configured signed ingest secret and a per-vehicle device reference. No certified hardware protocol or physical tracker was available to verify.
- Transport fee display is read-only in the Transport API. Payment collection and finance approval remain with authorized finance workflows.
- Branch/school authorization is enforced by service and tenant scope. A dashboard regression now scopes fleet-linked records and crew-derived data to visible branches.

## Evidence limits

No authenticated synthetic school, isolated PostgreSQL instance, browser session, PWA install session, Android emulator/device, or physical tracker was available. Buttons, forms, modals, exports, documents, database persistence, and all cross-portal journeys have not been exhaustively exercised. Their total count is **not measured**.

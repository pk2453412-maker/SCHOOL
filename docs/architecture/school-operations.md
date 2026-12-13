# School Operations

## Scope and entry points

Phase 24 uses the existing Arclivo school application and its shared PostgreSQL database. The staff hub is `/portal/operations`, and `/api/v1/school/operations/dashboard` returns authorized cards for library circulation, transport, hostel occupancy, inventory alerts, submitted procurement requests, open maintenance work, visitors on site, and pickup requests. The registry also exposes library, transport, hostel, inventory, procurement, assets, and front-office pages from the same navigation tree.

Server workflows live in `apps/web/src/server/operations/` and the library services live in `apps/web/src/server/library/`. Domain validation is kept in `packages/operations` and `packages/library`. All new service queries use the verified school actor and tenant transaction wrapper. Branch visibility is checked server-side; browser-provided school or role data is not trusted.

## Data and authorization

The additive schema reuses existing Student, Employee, GuardianAccountLink, StudentGuardianRelationship, Vendor, and audit records. Operational tables use school IDs, composite tenant relations, indexes, idempotency keys, and forced row-level security policies. The migration is `20261231000100_procurement_assets_front_office`; transport, hostel, inventory, and library models are in their existing Phase 24 migrations. No migration was applied during this implementation.

Permissions are grouped by the operation (`inventory.issue`, `procurement.approve`, `assets.assign`, `visitors.update`, and so on); module entitlements only control module availability. The `PROCUREMENT_MANAGER`, `ASSET_MANAGER`, and `FRONT_OFFICE_STAFF` roles are registered. Existing transport, hostel, library, and inventory roles remain scoped to their respective operations.

## Current workflow status

Library supports catalog/copy/member/policy setup, circulation, renewal, returns, reservations, and overdue estimates. Transport supports vehicles, routes, student allocations, trips, and boarding/drop events. Hostel supports facilities, beds, resident allocation, attendance, and guardian leave requests with staff gate-pass release. Inventory supports item and warehouse setup, exact three-decimal stock, batches, transfers, issue reservations and fulfillment, stocktakes, and reorder thresholds. Procurement supports requisitions, separate approval, quotations, purchase orders, and accepted/damaged goods receipts. Assets support registration, employee/location assignment, return, work orders, and state changes. Front office supports visitor check-in/out, appointments, authorized guardian pickup requests and staff release, and lost-and-found review.

These are initial operational slices. Paid/live GPS, vehicle-document workflows, hostel fees/mess/complaints/checkout, digital library delivery, fines posting, transfer/disposal/depreciation of assets, procurement returns and invoice reconciliation, bulk imports/exports, and full appointment lifecycle remain incomplete. Finance postings are not fabricated: only informational library fines and estimated procurement costs exist at present.

## Verification boundary

Schema validation and Prisma Client generation are performed with a process-local placeholder URL; this does not connect to PostgreSQL. No database reset, migration application, or deployment is part of this work. Live RLS, branch integration, concurrency, and browser end-to-end checks require the restricted PostgreSQL test login and are not claimed as passed.

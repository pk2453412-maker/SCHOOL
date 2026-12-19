# Phase 6 — Role and Workspace Inventory

## Source of truth inspected

- `packages/api-client/src/index.ts`: `MobileWorkspaceRole` is the five-value union `STUDENT`, `PARENT`, `TEACHER`, `EMPLOYEE`, `ADMIN`.
- `apps/mobile/src/permissions/role-capabilities.ts`: 26 school role profiles; each maps into one of those shared workspace families.
- `apps/mobile/src/navigation/route-policy.ts`: client route authorization by workspace, role keys, and evaluated permission flags.
- `apps/mobile/app`: Expo Router route groups currently include Admin, Leadership, Employee, Parent, Principal, Student, Teacher, Shared, Auth, and Workspace.

## Role profiles and current workspace family

| Role profile | Shared workspace family | Current dashboard route |
| --- | --- | --- |
| SCHOOL_OWNER | ADMIN | `/(admin)` |
| SCHOOL_ADMIN | ADMIN | `/(admin)` |
| BRANCH_ADMIN | ADMIN | `/(admin)` |
| PRINCIPAL | ADMIN | `/(principal)` |
| VICE_PRINCIPAL | ADMIN | `/(principal)` |
| ACADEMIC_COORDINATOR | ADMIN | `/(principal)` |
| EXAMINATION_CONTROLLER | ADMIN | `/(principal)` |
| TEACHER | TEACHER | `/(teacher)` |
| CLASS_TEACHER | TEACHER | `/(teacher)` |
| ACCOUNTANT | ADMIN | `/(admin)` |
| HR_MANAGER | ADMIN | `/(admin)` |
| RECEPTIONIST | ADMIN | `/(admin)` |
| ADMISSION_MANAGER | ADMIN | `/(admin)` |
| LIBRARIAN | EMPLOYEE | `/(employee)` |
| TRANSPORT_MANAGER | EMPLOYEE | `/(employee)` |
| TRANSPORT_DRIVER | EMPLOYEE | `/(employee)` |
| BUS_ATTENDANT | EMPLOYEE | `/(employee)` |
| HOSTEL_WARDEN | EMPLOYEE | `/(employee)` |
| INVENTORY_MANAGER | EMPLOYEE | `/(employee)` |
| INVENTORY_CLERK | EMPLOYEE | `/(employee)` |
| PROCUREMENT_MANAGER | EMPLOYEE | `/(employee)` |
| ASSET_MANAGER | EMPLOYEE | `/(employee)` |
| FRONT_OFFICE_STAFF | EMPLOYEE | `/(employee)` |
| WEBSITE_MANAGER | ADMIN | `/(admin)` |
| STUDENT | STUDENT | `/(student)` |
| PARENT | PARENT | `/(parent)` |

Custom roles are not separately represented in this static role-key matrix; their effective permission mapping and navigation remain unverified.

## Initial coverage and defect

Existing route groups include mobile screens for employee self-service, teacher, parent, student, school administration, principal, leadership workflows, scanner, notification preferences, offline queue, document viewing, and security. The 26 role profiles do not equate to 26 dedicated workspaces; most operational roles currently share Admin or Employee routes. Phase 6 must verify that each presented action is guarded by the backend permission contract and should not imply an unimplemented role dashboard exists.

The Admin and Principal route guards previously returned allow for any unrecognized route under those groups after the role check. The guard now explicitly allows registered root/More routes and capability-gated sections, and denies unrecognized paths. Regression coverage was added for School Admin and Principal unknown-route denial.

## Verification status

- Role profile inventory: **PASS** (26 source definitions enumerated).
- Workspace family inventory: **PASS** (5 API roles, 9 app route groups including shared/auth/workspace groups).
- Role-specific backend login: **BLOCKED** (no isolated QA endpoint/accounts).
- Workspace feature completeness: **PARTIALLY_TESTED**; see Phase 6 execution checkpoint for remaining work.

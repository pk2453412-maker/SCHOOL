# 02 — Role Inventory & Alias Resolution (All 12 Target Roles)

All 12 target roles exist in `SCHOOL_ROLE_CAPABILITY_MATRIX` (`apps/mobile/src/permissions/role-capabilities.ts` — 26 total school roles, zero platform admin roles).

| # | Role | Canonical Key | Aliases Handled | Family | Phase 01 Landing Route | Target Phase | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 01 | School Owner | `SCHOOL_OWNER` | `OWNER`, `School Owner` | `ADMIN` | `/(roles)/school-owner` | 02 | Shell + live admin KPIs |
| 02 | School Admin | `SCHOOL_ADMIN` | `School Admin` | `ADMIN` | `/(admin)` | 03–04 | Existing 5-tab workspace preserved |
| 03 | Branch Admin | `BRANCH_ADMIN` | `Branch Admin` | `ADMIN` | `/(roles)/branch-admin` | 05 | Shell + branch-scoped KPIs |
| 04 | Principal | `PRINCIPAL` | `Principal` | `ADMIN` | `/(principal)` | 06 | Existing 5-tab workspace preserved |
| 05 | Vice Principal | `VICE_PRINCIPAL` | `Vice Principal` | `ADMIN` | `/(roles)/vice-principal` | 07 | Shell + principal KPIs + substitutes |
| 06 | Academic Coordinator | `ACADEMIC_COORDINATOR` | `Academic Coordinator` | `ADMIN` | `/(roles)/academic-coordinator` | 08 | Shell + classes/subjects/workload |
| 07 | Receptionist | `RECEPTIONIST` | `FRONT_OFFICE_STAFF`, `Front Desk` | `ADMIN`/`EMPLOYEE` | `/(roles)/reception` | 09 | Dedicated shell mounting live `ReceptionDesk` |
| 08 | Transport Manager | `TRANSPORT_MANAGER` | `Transport Manager` | `EMPLOYEE` | `/(roles)/transport` | 10 | Dedicated shell mounting live `TransportDesk` |
| 09 | Driver | `TRANSPORT_DRIVER` | `DRIVER`, `Transport Driver` | `EMPLOYEE` | `/(roles)/driver` | 11 | Dedicated shell + live assigned trips |
| 10 | Hostel Warden | `HOSTEL_WARDEN` | `Hostel Warden` | `EMPLOYEE` | `/(roles)/hostel` | 12 | Dedicated shell mounting live `HostelDesk` |
| 11 | Examination Controller | `EXAMINATION_CONTROLLER` | `EXAM_CONTROLLER` | `ADMIN` | `/(roles)/exams` | 13 | Dedicated shell + live examinations list |
| 12 | Inventory Manager | `INVENTORY_MANAGER` | `INVENTORY_CLERK` | `EMPLOYEE` | `/(roles)/inventory` | 14 | Dedicated shell mounting live `InventoryDesk` |

## Preserved Existing Workspaces (Untouched)
- `STUDENT` → `/(student)`
- `PARENT` → `/(parent)`
- `TEACHER` / `CLASS_TEACHER` → `/(teacher)`
- `HR_MANAGER` → `/(hr)`
- `ACCOUNTANT` → `/(accountant)`
- `LIBRARIAN` → `/(librarian)`
- Generic `EMPLOYEE` → `/(employee)`

# 05 — Website to Mobile Parity Summary

| Role | Website Area | Mobile Landing (Phase 01) | Live Backend Connected | Assigned Deep Phase |
| --- | --- | --- | --- | --- |
| School Owner | `analytics`, `finance`, `hr`, `settings`, `reports`, `website` | `/(roles)/school-owner` | `GET /api/v1/mobile/dashboards/admin` | Phase 02 |
| School Admin | `students`, `admissions`, `employees`, `academics`, `finance`, `approvals` | `/(admin)` | Existing 5-tab Admin workspace | Phases 03–04 |
| Branch Admin | Branch-scoped `students`, `attendance`, `admissions`, `reports` | `/(roles)/branch-admin` | `GET /api/v1/mobile/dashboards/admin` | Phase 05 |
| Principal | `academics`, `attendance`, `examinations`, `reports`, `approvals` | `/(principal)` | Existing 5-tab Principal workspace | Phase 06 |
| Vice Principal | `academics/substitutes`, `attendance`, `leave`, `timetable` | `/(roles)/vice-principal` | `GET /api/v1/mobile/dashboards/principal` | Phase 07 |
| Academic Coordinator | `academics`, `timetable`, `lms`, `workload` | `/(roles)/academic-coordinator` | `GET /api/v1/mobile/dashboards/principal` | Phase 08 |
| Receptionist | `front-office` (1 page, 10 APIs) + `admissions/enquiries` | `/(roles)/reception` | Live `ReceptionDesk` | Phase 09 |
| Transport Manager | `transport` (5 pages, 9 APIs) | `/(roles)/transport` | Live `TransportDesk` | Phase 10 |
| Driver | `transport/trips` | `/(roles)/driver` | Live `GET /api/v1/school/transport/trips` | Phase 11 |
| Hostel Warden | `hostel` (7 pages, 10 APIs) | `/(roles)/hostel` | Live `HostelDesk` | Phase 12 |
| Examination Controller | `examinations` (31 pages, 35 APIs) | `/(roles)/exams` | Live `GET /api/v1/school/examinations` | Phase 13 |
| Inventory Manager | `inventory` (8 pages, 17 APIs) | `/(roles)/inventory` | Live `InventoryDesk` | Phase 14 |

All 12 roles now have dedicated landing shells with separated **My Workspace** employee self-service (`/(roles)/my-workspace` → `/(employee)/*`). Deep module workflows remain scoped to Phases 02–14.

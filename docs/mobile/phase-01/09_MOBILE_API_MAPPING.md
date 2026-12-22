# 09 — Mobile API Mapping (Phase 01 Foundation)

| Role Shell | Endpoint | Status |
| --- | --- | --- |
| School Owner (`school-owner.tsx`) | `GET /api/v1/mobile/dashboards/admin` | Wired |
| Branch Admin (`branch-admin.tsx`) | `GET /api/v1/mobile/dashboards/admin` | Wired |
| Vice Principal (`vice-principal.tsx`) | `GET /api/v1/mobile/dashboards/principal` | Wired |
| Academic Coordinator (`academic-coordinator.tsx`) | `GET /api/v1/mobile/dashboards/principal` | Wired |
| Receptionist (`reception.tsx`) | `GET/POST /api/v1/school/front-office/**` via `ReceptionDesk` | Wired |
| Transport Manager (`transport.tsx`) | `GET/POST /api/v1/school/transport/**` via `TransportDesk` | Wired |
| Driver (`driver.tsx`) | `GET /api/v1/school/transport/trips?limit=15` | Wired |
| Hostel Warden (`hostel.tsx`) | `GET/POST /api/v1/school/hostel/**` via `HostelDesk` | Wired |
| Examination Controller (`exams.tsx`) | `GET /api/v1/school/examinations?limit=15` | Wired |
| Inventory Manager (`inventory.tsx`) | `GET/POST /api/v1/school/inventory/**` via `InventoryDesk` | Wired |
| My Workspace (`my-workspace.tsx`) | `/api/v1/school/self-service/employee/**` via `/(employee)/*` | Wired |

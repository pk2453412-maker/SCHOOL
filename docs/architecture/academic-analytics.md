# Academic Analytics, Reports & Future Phase Contracts

- **Live ERP Dashboard Widgets (`widget-registry.ts` / `dashboard.service.ts`)**: Exposes `academics.class_count`, `academics.section_count`, `academics.subject_count`, `academics.room_count`, `academics.timetable_status`, and `academics.teacher_workload` computed exclusively from live PostgreSQL tables.
- **Reports & Formula-Safe Exports (`runAcademicReport`)**: Generates class strength, capacity, workload, and coverage datasets in JSON, CSV, and Excel (`.xlsx`), neutralizing spreadsheet formula prefixes (`=`, `+`, `-`, `@`) via `sanitizeSpreadsheetCell`.
- **Future Contracts (`getAcademicFutureModuleContracts`)**: Publishes documented typed contracts for Phase 20 (Attendance), Phase 21 (Fees), Phase 22 (Homework), Phase 23 (Examinations), and Phase 28 (Self-Service Portals) while keeping unbuilt modules `PLANNED`.

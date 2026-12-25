# Employee management tests

## Automated evidence

- `packages/hrms/tests/hrms-core.test.ts`: lifecycle state machine, organization hierarchy, compensation precision/overlap, bank-data encryption and masking, employee-code formatting, import safety and synthetic document generation.
- `apps/mobile/tests/hr-workflows.test.tsx`: HR directory with API-backed synthetic employee data and workspace routing.
- `apps/web/src/features/self-service/EmployeeTasksPanel.test.tsx` and `EmployeeSelfServiceService.test.ts`: employee task/profile self-service behavior.

## Not verified

Employee creation/update persistence, account provisioning, teacher/driver/librarian role mapping, branch authorization, profile synchronization and private document storage require the isolated database and authorized test accounts. No real employee was created or changed.

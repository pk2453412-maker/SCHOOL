# Employee workspace

Implemented in the existing `(employee)` route group from earlier phases and retained in this run.

## Screens

- Home dashboard (`index.tsx`).
- Attendance (`attendance.tsx`) with self-service attendance and employee punch endpoint.
- Leave (`leave.tsx`) applying/withdrawing leave.
- Payslips (`payslips.tsx`) with secure payslip access.
- Tasks (`tasks.tsx`) with status updates.
- Assets (`assets.tsx`), documents (`documents.tsx`), profile (`profile.tsx`), and More (`more.tsx`).

## Authorization/security

- Uses authenticated employee bootstrap and linked employee records.
- Self-service endpoints scope to the authenticated employee.
- No salary data from other employees is fetched.
- Session storage and cache cleanup are covered by existing security tests.

## Remaining

Connected workflow verification, offline draft proof, and Hindi translations for new department-adjacent strings.

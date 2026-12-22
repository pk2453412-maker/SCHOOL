# 03 — Website Portal Feature Inventory (Measured Directly)

**Total `page.tsx` routes discovered under `apps/web/src/app/(portal)/portal/`:** **353**

## Page Count by Portal Module
| Module | Pages | Primary Target Roles / Phase |
| --- | --- | --- |
| `examinations` | 31 | Examination Controller (Phase 13), Principal (06), Academic Coordinator (08) |
| `finance` | 31 | School Owner (02), School Admin Part 2 (04), Accountant (existing) |
| `lms` | 23 | Academic Coordinator (08), Teacher (existing) |
| `hr` | 20 | School Owner (02), School Admin (04), HR (existing) |
| `settings` | 19 | School Owner (02), School Admin (04) |
| `teacher` | 18 | Teacher (existing) |
| `analytics` | 18 | School Owner (02), Branch Admin (05), Principal (06) |
| `library` | 17 | Librarian (existing) |
| `website` | 16 | School Owner (02), School Admin (04) |
| `automation` | 15 | School Owner (02), School Admin (04) |
| `payroll` | 13 | School Owner (02), HR/Accountant (existing) |
| `students` | 13 | School Admin Part 1 (03), Branch Admin (05) |
| `academics` | 12 | Principal (06), Vice Principal (07), Academic Coordinator (08) |
| `communication` | 8 | School Admin (04), Principal (06), Receptionist (09) |
| `reports` | 8 | School Owner (02), Branch Admin (05), Principal (06) |
| `attendance` | 8 | School Admin (03), Branch Admin (05), Vice Principal (07) |
| `inventory` | 8 | Inventory Manager (Phase 14) |
| `hostel` | 7 | Hostel Warden (Phase 12) |
| `admissions` | 6 | School Admin Part 1 (03), Branch Admin (05), Receptionist (09) |
| `transport` | 5 | Transport Manager (Phase 10), Driver (Phase 11) |
| `employees` | 3 | School Admin Part 1 (03), HR (existing) |
| `support` | 3 | School Owner (02), School Admin (04) |
| `guardians` | 2 | School Admin Part 1 (03) |
| `leave` | 2 | School Admin (03), Principal (06), Vice Principal (07) |
| `front-office` | 1 | Receptionist (Phase 09) |
| Other single-page roots (`dashboard`, `operations`, `assets`, `tasks`, `calendar`, `transfers`, `promotion`, etc.) | 36 | Shared across roles |

## Backend API Route Counts (Operational Target Modules)
- `/api/v1/school/examinations/**`: **35** handlers
- `/api/v1/school/inventory/**`: **17** handlers
- `/api/v1/school/hostel/**`: **10** handlers
- `/api/v1/school/front-office/**`: **10** handlers
- `/api/v1/school/transport/**`: **9** handlers

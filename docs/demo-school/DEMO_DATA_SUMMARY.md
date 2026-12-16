# Demo Data Summary

All records below are in the isolated local `arclivo_school` database and were created through authenticated application workflows. API responses were used for tenant-scoped counts; no direct RLS-bypassing row-count claims are used here.

| Record type | Actual count / state |
|---|---:|
| Schools | 1 target school: Sunrise Public School |
| Branches | 2: Main Campus and East Campus |
| Academic sessions | 1: 2026–2027 |
| Main Campus grades/classes | 15 |
| Main Campus sections | 30 |
| Main Campus subjects | 17 |
| Students | 500, active-session enrollments |
| Guardians | 500 |
| Student-guardian links | 500 |
| Employees | 20: 15 teachers and 5 management/administrative staff |
| Website | 1 project, 20 draft pages, unpublished |
| Fee assignments | 500 |
| December 2026 invoices | 500 |
| Local payment records | 1 verified demo payment and receipt for Aarav Sharma |
| School support tickets | 1 (`TKT-000001`, `NEW`) |

The 30-teacher/15-nonteaching target was reduced to fit the configured capacity of 20 employees. No plan limits or role permissions were overridden. East Campus exists but its academic configuration is not exposed to the School Owner account. Timetables, attendance, homework, examinations, marks, published results, payroll, and student/parent/teacher login accounts have not been populated.

The ₹3,500 payment record uses local demo metadata and did not transfer real money. The other 499 invoices remain outstanding, totaling ₹17,46,500.

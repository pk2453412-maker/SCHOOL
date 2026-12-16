# Role Access Guide

## Verified

- The local Sunrise School Owner credentials are stored in the ignored `.env.local-demo-accounts` file.
- Login at [http://localhost:3000/login](http://localhost:3000/login), selecting the School context and code `SPS-DEMO-001`.
- The real `/api/auth/login` endpoint returned an authenticated session. The session accessed the school support category, ticket-create, ticket-list, and ticket-detail APIs. MFA was not required for this local school owner.
- School Owner access is branch-scoped to Main Campus. East Campus queries return `403` and access was not widened.

## Not verified in this run

- A local account bundle contains platform Super Admin fields, including an MFA seed, but no Super Admin MFA challenge or browser sign-in was completed.
- Billing Manager, Sales Executive, Support Executive, Website Designer, School Administrator, Principal, Teacher, Accountant, HR Manager, Student, Parent, and Employee sessions were not authenticated.
- Unit authorization tests passed; those tests do not replace actual sign-in verification for each account.

Do not share credential values in documentation. Use only the supported login and MFA flows; do not promote accounts or change role assignments directly in SQL.

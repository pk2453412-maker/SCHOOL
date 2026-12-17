# Complete role test matrix

Actual registry: 32 roles. Planned brief inventory: 25 roles. Test accounts: 0; successful logins: 0. All login and workspace checks are BLOCKED because the isolated app/DB environment and linked fixtures are absent.

Exact key matches: 22; renamed planned roles: 3; missing planned roles: 0; additional supported roles: 7.

## Planned name aliases

| Planned key        | Actual key             | Actual display name    |
| ------------------ | ---------------------- | ---------------------- |
| EXAM_CONTROLLER    | EXAMINATION_CONTROLLER | Examination Controller |
| ADMISSIONS_OFFICER | ADMISSION_MANAGER      | Admission Manager      |
| HOSTEL_MANAGER     | HOSTEL_WARDEN          | Hostel Warden          |

## Every discovered role

| Role                   | Context  | Grants | Inventory status          | Account         | Login   | Permission tests per role |
| ---------------------- | -------- | ------ | ------------------------- | --------------- | ------- | ------------------------- |
| SUPER_ADMIN            | PLATFORM | 110    | PLANNED_KEY_MATCH         | NOT_PROVISIONED | BLOCKED | NOT_TESTED_PER_ROLE       |
| PLATFORM_ADMIN         | PLATFORM | 12     | PLANNED_KEY_MATCH         | NOT_PROVISIONED | BLOCKED | NOT_TESTED_PER_ROLE       |
| WEBSITE_DESIGNER       | PLATFORM | 15     | PLANNED_KEY_MATCH         | NOT_PROVISIONED | BLOCKED | NOT_TESTED_PER_ROLE       |
| SUPPORT_EXECUTIVE      | PLATFORM | 4      | PLANNED_KEY_MATCH         | NOT_PROVISIONED | BLOCKED | NOT_TESTED_PER_ROLE       |
| SALES_EXECUTIVE        | PLATFORM | 9      | PLANNED_KEY_MATCH         | NOT_PROVISIONED | BLOCKED | NOT_TESTED_PER_ROLE       |
| BILLING_MANAGER        | PLATFORM | 12     | PLANNED_KEY_MATCH         | NOT_PROVISIONED | BLOCKED | NOT_TESTED_PER_ROLE       |
| SCHOOL_OWNER           | SCHOOL   | 480    | PLANNED_KEY_MATCH         | NOT_PROVISIONED | BLOCKED | NOT_TESTED_PER_ROLE       |
| SCHOOL_ADMIN           | SCHOOL   | 428    | PLANNED_KEY_MATCH         | NOT_PROVISIONED | BLOCKED | NOT_TESTED_PER_ROLE       |
| BRANCH_ADMIN           | SCHOOL   | 196    | PLANNED_KEY_MATCH         | NOT_PROVISIONED | BLOCKED | NOT_TESTED_PER_ROLE       |
| PRINCIPAL              | SCHOOL   | 211    | PLANNED_KEY_MATCH         | NOT_PROVISIONED | BLOCKED | NOT_TESTED_PER_ROLE       |
| VICE_PRINCIPAL         | SCHOOL   | 56     | PLANNED_KEY_MATCH         | NOT_PROVISIONED | BLOCKED | NOT_TESTED_PER_ROLE       |
| ACADEMIC_COORDINATOR   | SCHOOL   | 117    | PLANNED_KEY_MATCH         | NOT_PROVISIONED | BLOCKED | NOT_TESTED_PER_ROLE       |
| EXAMINATION_CONTROLLER | SCHOOL   | 61     | PLANNED_ROLE_RENAMED      | NOT_PROVISIONED | BLOCKED | NOT_TESTED_PER_ROLE       |
| TEACHER                | SCHOOL   | 88     | PLANNED_KEY_MATCH         | NOT_PROVISIONED | BLOCKED | NOT_TESTED_PER_ROLE       |
| CLASS_TEACHER          | SCHOOL   | 45     | PLANNED_KEY_MATCH         | NOT_PROVISIONED | BLOCKED | NOT_TESTED_PER_ROLE       |
| ACCOUNTANT             | SCHOOL   | 67     | PLANNED_KEY_MATCH         | NOT_PROVISIONED | BLOCKED | NOT_TESTED_PER_ROLE       |
| HR_MANAGER             | SCHOOL   | 96     | PLANNED_KEY_MATCH         | NOT_PROVISIONED | BLOCKED | NOT_TESTED_PER_ROLE       |
| RECEPTIONIST           | SCHOOL   | 22     | PLANNED_KEY_MATCH         | NOT_PROVISIONED | BLOCKED | NOT_TESTED_PER_ROLE       |
| ADMISSION_MANAGER      | SCHOOL   | 35     | PLANNED_ROLE_RENAMED      | NOT_PROVISIONED | BLOCKED | NOT_TESTED_PER_ROLE       |
| LIBRARIAN              | SCHOOL   | 14     | PLANNED_KEY_MATCH         | NOT_PROVISIONED | BLOCKED | NOT_TESTED_PER_ROLE       |
| TRANSPORT_MANAGER      | SCHOOL   | 19     | PLANNED_KEY_MATCH         | NOT_PROVISIONED | BLOCKED | NOT_TESTED_PER_ROLE       |
| TRANSPORT_DRIVER       | SCHOOL   | 4      | ADDITIONAL_SUPPORTED_ROLE | NOT_PROVISIONED | BLOCKED | NOT_TESTED_PER_ROLE       |
| BUS_ATTENDANT          | SCHOOL   | 4      | ADDITIONAL_SUPPORTED_ROLE | NOT_PROVISIONED | BLOCKED | NOT_TESTED_PER_ROLE       |
| HOSTEL_WARDEN          | SCHOOL   | 14     | PLANNED_ROLE_RENAMED      | NOT_PROVISIONED | BLOCKED | NOT_TESTED_PER_ROLE       |
| INVENTORY_MANAGER      | SCHOOL   | 14     | ADDITIONAL_SUPPORTED_ROLE | NOT_PROVISIONED | BLOCKED | NOT_TESTED_PER_ROLE       |
| INVENTORY_CLERK        | SCHOOL   | 5      | ADDITIONAL_SUPPORTED_ROLE | NOT_PROVISIONED | BLOCKED | NOT_TESTED_PER_ROLE       |
| PROCUREMENT_MANAGER    | SCHOOL   | 13     | ADDITIONAL_SUPPORTED_ROLE | NOT_PROVISIONED | BLOCKED | NOT_TESTED_PER_ROLE       |
| ASSET_MANAGER          | SCHOOL   | 9      | ADDITIONAL_SUPPORTED_ROLE | NOT_PROVISIONED | BLOCKED | NOT_TESTED_PER_ROLE       |
| FRONT_OFFICE_STAFF     | SCHOOL   | 6      | ADDITIONAL_SUPPORTED_ROLE | NOT_PROVISIONED | BLOCKED | NOT_TESTED_PER_ROLE       |
| WEBSITE_MANAGER        | SCHOOL   | 43     | PLANNED_KEY_MATCH         | NOT_PROVISIONED | BLOCKED | NOT_TESTED_PER_ROLE       |
| STUDENT                | SCHOOL   | 21     | PLANNED_KEY_MATCH         | NOT_PROVISIONED | BLOCKED | NOT_TESTED_PER_ROLE       |
| PARENT                 | SCHOOL   | 29     | PLANNED_KEY_MATCH         | NOT_PROVISIONED | BLOCKED | NOT_TESTED_PER_ROLE       |

The permission registry/policy unit suite passed for mapped scenarios, but it does not establish each role's browser login, route access, assigned-record scope, or API allow/deny behavior.

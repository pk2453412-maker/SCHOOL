# Parent cross-portal tests

## Source boundaries

Parent data is exposed through verified guardian services and shared school fee, notification, communication, meetings, documents and transport services. Parent query keys and API requests carry the selected child where applicable. Dashboard and shared-source tests do not prove that another role's write is visible to a real Parent account.

## Workflow matrix

| Workflow | Static/API source | Automated contract coverage | PostgreSQL/runtime result |
| --- | --- | --- | --- |
| Teacher attendance → Parent view | Present | Parent attendance/dashboard tests | BLOCKED |
| Teacher homework → student submission → Parent view | Present | Dashboard homework rendering | BLOCKED |
| Teacher evaluation → Parent feedback | Present | Parent dashboard feedback rendering | BLOCKED |
| Published marks → Parent report card | Present | Navigation and dashboard result contracts | BLOCKED |
| Accountant invoice → Parent fee ledger | Present | Parent fee component and mobile fee tests | BLOCKED |
| Sandbox payment → accountant/student/Parent update | Present | Mocked checkout-return navigation only | BLOCKED |
| Parent leave/request → staff approval → Parent status | Present | Request source reviewed | BLOCKED |
| Profile correction → approved identity sync | Shared account request route present | No end-to-end approval contract | BLOCKED |
| Published notice → Parent notification | Present | Dashboard notice rendering | BLOCKED |
| Teacher slot → Parent PTM booking | Present | Parent meeting panel/service tests | BLOCKED |
| Library issue → Parent reminder | Present | Library route/source reviewed | BLOCKED |
| Transport assignment/simulated trip → Parent | Present | No live-trip contract | BLOCKED |
| Support response → Parent | Shared support route present | No authenticated ticket round trip | BLOCKED |
| ID card publication → Parent download | Present | Document component tests only | BLOCKED |
| Parent child switch → all child-scoped modules | Present | Cache and finance selection regressions | PARTIALLY VERIFIED |

No real communication or payment was sent. Database and account-dependent workflows require the isolated QA stack and authorized synthetic accounts.

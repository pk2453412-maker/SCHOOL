# Privacy and Safeguarding Report — Phase 5

| Control | Evidence | Status |
| --- | --- | --- |
| Parent route gate | Shared `WorkspaceRouteGuard` requires `PARENT` workspace | Unit/source verified; not a backend authorization proof |
| Linked child selection | Picker only receives bootstrap linked children; store rejects unknown IDs | Component/store tests |
| Child-scoped query keys | Parent queries include selected child ID and workspace epoch | Source reviewed |
| Request cancellation and cache cleanup | Child-scoped Parent reads pass AbortSignal; prior child queries are canceled and removed on switch | Automated regression tests pass |
| Academic/fee visibility | Screens check `can_access_academics` / `can_access_fees`; server remains authoritative | Source reviewed; live deny tests blocked |
| Published result privacy | Parent result service filters `isPublished: true`; UI maps only returned records | Service source reviewed; server test not run |
| Teacher assigned scope | Teacher capability registry describes assigned class/subject scope; endpoints are expected to enforce it | Source reviewed; live cross-class tests blocked |
| Logout/test transport | Mobile Vitest setup denies unmocked fetch by default | Verified by test setup and passing suite |
| Financial/employee/private docs | No payment or private document operation was executed | Protected from test mutation |

The initial baseline test run occurred before the new global network-deny guard. It invoked the Student logout test using a fixture without an access token or refresh token; the request could reach the local dev listener, but no authenticated mutation or data change was observed. The test was not rerun until fetch was denied by default. No production or school data mutation evidence exists. Future mobile unit tests now fail closed unless they explicitly stub HTTP.

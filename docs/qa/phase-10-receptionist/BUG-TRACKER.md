# Bug tracker

| ID | Priority | Problem | Root cause | Fix | Retest status |
|---|---|---|---|---|---|
| REC-10-01 | P1 | Host conflicts were checked only by the mobile client; concurrent/direct API requests could book overlapping slots | No server-side conflict check or host serialization | Added same-school/host PostgreSQL transaction advisory lock, active-status query and 30-minute conflict rejection | Shared conflict tests and mobile regression passed; DB concurrency test BLOCKED |
| REC-10-02 | P1 | Appointment datetime-local values were converted using device/browser timezone | `new Date(local).toISOString()` used in web and Android | Added IANA school-time conversion; nonexistent DST local times return invalid; web gets workspace timezone | Core helper + mobile create regression passed; web lint passed |
| REC-10-03 | P2 | “Today” appointment filter and fallback date used UTC/device date rather than school date | UTC string slicing and device-local rendering | Filter and fallback now use school timezone; appointment dates render in school timezone | Core helper + mobile regression passed |
| REC-10-04 | P2 | Web Front Office page rendered without a page-level `visitors.view` check | Page returned client component unconditionally | Server page resolves school workspace and renders access-denied state without permission | Web ESLint passed; authenticated browser test BLOCKED |

No database migration was needed. Existing Phase 08 working tree changes were left untouched. Existing user untracked files were preserved.


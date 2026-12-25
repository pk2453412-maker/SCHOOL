# Phase 08 — bug tracker

| ID | Priority | Finding | Evidence/root cause | Fix | Retest/status |
| --- | --- | --- | --- | --- | --- |
| HR-08-001 | P1 | Mobile HR calendar defaults could select a different date from the school | Five HR screens derived `YYYY-MM-DD` from UTC ISO strings | Shared IANA timezone date helper; use school timezone in attendance, home, add employee, shifts and lifecycle | Mobile helper/workflow suite passed |
| HR-08-002 | P1 | Employee attendance listing truncated at 150 and page-local counts did not represent the workforce | Register returned a fixed `take: 150`; totals were based on fetched rows | Server pagination (default 50, cap 100), full filtered count and status aggregates; Android paging and server summary | Mobile HR suite passed; web typecheck has unrelated errors |
| HR-08-003 | P1 | Attendance punch times were not explicitly localized for the school | API returns instants, while mobile formatted raw values | Format ISO instants with school timezone; preserve `HH:mm` compatibility | Helper and screen regression passed |
| HR-08-004 | P2 | Branch transfer could be submitted without a destination | Lifecycle UI omitted `toBranchId`; shared schema allowed null for `BRANCH_TRANSFER` | Add authorized mobile branch picker and require a destination in the shared HRMS schema | Mobile workflow and HRMS schema regression tests pass |
| QA-08-001 | P1 | Authenticated PostgreSQL workflows not verified | `pnpm qa:setup` stopped before database use because Docker Desktop Linux engine pipe was missing | Blocked; no database or real records changed | Open |
| QA-08-002 | P2 | Website/PWA visual and PWA lifecycle evidence not captured | No authenticated browser run or screenshot capture | Blocked; see screenshot directory notes | Open |
| QA-08-003 | P2 | Android native runtime not verified | No `adb` command/device evidence available | Blocked; source/type/component checks only | Open |
| QA-08-004 | P2 | Full web typecheck fails outside HR scope | Support priority/model and marketing CRM typing errors | Not changed in Phase 08 because unrelated to HR | Open; see TEST-RESULTS |

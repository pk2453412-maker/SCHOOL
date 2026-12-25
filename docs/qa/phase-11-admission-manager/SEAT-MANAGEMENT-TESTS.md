# Seat management tests

| Check | Result |
|---|---|
| Student conversion calls active-student capacity reservation | Source found; not run against DB |
| Per-session/class/section seat capacity | Not found in this admission flow |
| Seat filled/remaining count, waitlist and selection order | Not found |
| Concurrent class seat reservation | Not verified; requires isolated PostgreSQL integration |
| Admission dashboard capacity reconciliation | Blocked; no admission seat source found |

The existing global student-capacity reservation is not evidence of class-level admission seats.

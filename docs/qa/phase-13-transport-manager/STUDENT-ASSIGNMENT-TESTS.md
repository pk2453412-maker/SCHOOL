# Student assignment tests

Website `/portal/transport/allocations`, Android `allocations`, allocation/request APIs, student enrollment and fee-read paths were discovered. Dashboard allocations and enrollment/invoice summaries now use visible branch scope and only selected student IDs.

| Case | Expected | Actual / status |
| --- | --- | --- |
| Over-capacity request approval | Reject before assignment | PASS — existing backend regression |
| Branch dashboard allocation, enrollment and fee context | No cross-branch student data in derived summaries | Query scoping implemented; isolated DB authorization NOT TESTED |
| Assign/change/cancel student route and stops | Preserve capacity, student, branch, session and effective dates | NOT TESTED end to end |
| Parent and student portals reflect approved assignment | Same child/route/stop details | NOT TESTED — no synthetic portal accounts |
| Pickup/drop passenger manifest | Correct guardian and student mapping | Existing safety guards have unit coverage; real workflow NOT TESTED |

No student data, allocation, pickup, or drop record was changed.

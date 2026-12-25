# Driver management tests

Driver and conductor screens, role assignments, driver attendance, leave, documents, and duty APIs were discovered. Driver records are sourced from authorized employee/role links; this phase did not replace HR ownership of employee creation.

| Case | Expected | Actual / status |
| --- | --- | --- |
| Dashboard crew filtering | Include only active employees in the visible branch set | PASS — service query regression coverage |
| Approved leave | Do not count a driver on leave as available | PASS — availability helper regression |
| Driver assigned to today’s scheduled/active trip | Do not count as available | PASS — helper contract; end-to-end dashboard fixture not run |
| HR employee to Transport profile to Driver Portal | Same employee and assignments across portals | NOT TESTED end to end — no synthetic accounts |
| License upload, verification, renewal and substitute driver | Follow configured permissions and policy | NOT TESTED end to end |

No real employee data was used or changed.

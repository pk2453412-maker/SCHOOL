# Trip schedule tests

The driver workspace query is scoped to the signed-in employee and visible branches. It returns current/upcoming trips plus departed trips; completed/cancelled records are exposed in history. Trips are ordered by trip date and scheduled departure.

| Case                                                           | Result                                                                     |
| -------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Upcoming and multiple trips render/select                      | PARTIALLY VERIFIED — UI/source reviewed; no live schedule fixture          |
| Active `IN_PROGRESS` trip selection                            | PASS — automated mobile workflow suite                                     |
| Departed `DELAYED` trip selection                              | PASS — shared active-trip rule requires `actualDepartAt`                   |
| Delayed but not departed trip stays pre-trip                   | PASS — helper regression test and client logic                             |
| School holiday, leave, substitute, overlapping trips, timezone | NOT TESTED — no seeded isolated test data                                  |
| Trip history visibility                                        | SOURCE REVIEWED — dedicated native history screen and scoped service query |

No trip was started or altered against a real school schedule.

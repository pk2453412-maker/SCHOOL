# Capacity tests

Existing shared transport domain tests cover occupancy, overbooking and replacement-vehicle constraints. Transport request approval has a regression that rejects over-capacity approval.

| Example | Expected | Evidence / status |
| --- | --- | --- |
| Dashboard has 375 active allocations across routes | Show 375 assigned and exact per-route occupancy, regardless of 250-row preview cap | PASS — Phase 13 count/groupBy regression |
| 40 seats, 30 active student allocations | 10 seats available | Capacity helper contract exists; this arithmetic case was not separately executed as a DB fixture |
| 50 seats, 50 allocations | 0 available, no new assignment | Existing domain occupancy test; PASS |
| 40 seats, request 45 | Reject excess 5 | Existing backend request-approval regression; PASS |
| Reduce capacity below active allocations | Reject change | Vehicle update service enforces capacity; DB workflow NOT TESTED |
| Concurrent last-seat assignment / vehicle replacement | Preserve safe capacity | Existing domain concurrency/replacement contract test; PASS |

Actual route-specific seat counts, staff seating rules, multiple shifts and branch concurrency were not compared against PostgreSQL data.

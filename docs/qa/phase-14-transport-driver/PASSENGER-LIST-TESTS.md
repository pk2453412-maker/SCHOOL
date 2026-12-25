# Passenger list tests

Passenger allocations shown for a trip are now filtered on route, trip direction (`PICKUP`, `DROP`, or `BOTH`), and effective date range. This shared selection drives the dashboard count, trip reconciliation count, route stop counts, and student roster.

| Case                                                 | Result                                            |
| ---------------------------------------------------- | ------------------------------------------------- |
| Current pickup allocation and BOTH mode              | PASS — Phase 14 unit test                         |
| Wrong direction, expired allocation, different route | PASS — Phase 14 unit test excludes each           |
| Student display mapping and stop ordering            | SOURCE REVIEWED; mobile synthetic UI suite passes |
| Multiple routes/temporary assignments with DB data   | NOT TESTED — no isolated database fixture         |
| Student privacy in screenshots                       | PASS — no passenger screenshots created           |

No real student record was accessed or changed.

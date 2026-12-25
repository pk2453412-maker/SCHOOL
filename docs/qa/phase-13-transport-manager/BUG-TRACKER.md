# Phase 13 — Bug tracker

| ID | Priority | Problem and root cause | Fix | Retest |
| --- | --- | --- | --- | --- |
| TR-13-01 | P1 | A running trip could make a vehicle marker look live even when GPS was offline. Marker color followed trip state. | Marker color now follows GPS freshness; offline/unavailable running trips are neutral gray. | PASS — mobile regression in `tests/phase10-responsive.test.tsx` |
| TR-13-02 | P1 | Dashboard fetched a fixed newest-event window across the fleet, so a busy vehicle could crowd out another vehicle’s latest ping. | Group by visible vehicle’s maximum recorded timestamp, then fetch those exact latest events. | PASS — Phase 13 service regression |
| TR-13-03 | P1 | Signed external telemetry accepted a valid device signature without confirming that the device was assigned to the target vehicle. | Verify the configured per-vehicle device reference before recording telemetry. | PASS — service regression; mismatch returns `GPS_DEVICE_MISMATCH` |
| TR-13-04 | P1 | The same external tracker reference could be configured on multiple vehicles in one school. | School-scoped transaction lock and duplicate check; reject with `GPS_DEVICE_IN_USE`. | PASS — service regression |
| TR-13-05 | P1 | Dashboard trip events, school events, employee verification/leave and vehicle documents could include records outside the visible branch scope. | Apply branch scope to dashboard queries and restrict dependent records by visible vehicle/employee IDs. | PASS — branch-scope regression; isolated DB authorization still untested |
| TR-13-06 | P2 | Dashboard available-driver count included crew assigned to today’s trips and could treat an unclassified attendant as a driver. | Resolve crew roles from role/trip assignments; exclude today’s scheduled/active trip drivers and approved leave. | PASS — helper regression; authenticated dashboard comparison untested |
| TR-13-07 | P2 | Vehicle registration UI/API did not consistently expose and persist the configured GPS tracker reference. | Add validated optional reference to base and extended vehicle schemas, web form/table and mobile profile; enforce uniqueness. | PASS — API/domain assertions; browser/device workflow untested |
| TR-13-08 | P1 | Dashboard student and per-route capacity counts were derived from a 250-allocation preview, undercounting larger fleets. | Use branch-scoped database count and route group-by metrics for totals/capacity; retain the bounded preview for screen details. | PASS — 375-allocation synthetic count/group regression |

No critical passenger, guardian, real-location, or financial discrepancy was tested against production data. Those workflows remain unverified rather than being labeled fixed.

# Pickup and drop tests

| Scenario                                   | Result                                                                               | Evidence |
| ------------------------------------------ | ------------------------------------------------------------------------------------ | -------- |
| Pickup boarding/absence operation          | SOURCE REVIEWED — manifest stop and idempotent operation paths remain                |
| Drop campus boarding/absence               | SOURCE REVIEWED — backend requires school boarding before drop stops                 |
| Guardian handover authorization            | SOURCE REVIEWED — verified, active, authorized relationship is rechecked at handover |
| Handover exception/hold                    | SOURCE REVIEWED — existing workflow retained                                         |
| Stop completion while passenger unresolved | PASS — driver backend regression test                                                |
| Active delayed trip handover/stop actions  | PASS — active state helper now includes departed delayed trips                       |
| Guardian identity or card scanner          | NOT TESTED live — no synthetic guardian/student session                              |

No pickup, drop, handover, or guardian notification was recorded.

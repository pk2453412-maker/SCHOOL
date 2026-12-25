# Maintenance tests

Maintenance screen/API and dashboard overdue/upcoming maintenance queries were found. Existing service guards prevent removing a vehicle from service while an in-progress trip is running.

| Case | Expected | Actual / status |
| --- | --- | --- |
| Set vehicle under maintenance during active trip | Reject until trip is finished or reassigned | PASS — existing service guard; DB integration not run |
| Service due date and overdue reminder | Follow stored maintenance status/date | Query logic discovered; fixture comparison NOT TESTED |
| Maintenance close and vehicle availability | Follow configured clear/repair workflow | NOT TESTED end to end |
| Maintenance expense approval | Preserve finance workflow | NOT TESTED |

No maintenance record or vehicle status was changed in an operational database.

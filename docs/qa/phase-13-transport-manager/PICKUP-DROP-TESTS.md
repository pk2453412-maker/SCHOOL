# Pickup and drop tests

Trip passenger event, stop-progress, reconciliation, early release and guardian verification handlers were discovered.

| Case | Expected | Actual / status |
| --- | --- | --- |
| Passenger pickup/status event | Append a correctly scoped trip event | Workflow NOT TESTED against database |
| Drop marked as school-boarded after front-office early release | Reject conflicting status | PASS — backend regression |
| Guardian handover recipient or method missing | Reject handover | PASS — backend regression |
| Incomplete passenger reconciliation | Block trip completion | PASS — backend regression |
| Parent notification and multi-child context | Notify only applicable authorized guardian/child | NOT TESTED end to end |

No live pickup/drop was recorded and no real message was sent.

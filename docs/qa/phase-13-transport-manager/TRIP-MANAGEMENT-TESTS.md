# Trip management tests

Website `/portal/transport/trips`, Android `trips`, trip APIs, status, checklist, passenger, stop-progress and reconciliation handlers were discovered.

| Case | Expected | Actual / status |
| --- | --- | --- |
| Mandatory pre-trip checklist failure | Do not mark trip ready/clear | PASS — service regression |
| Passenger reconciliation incomplete | Do not mark trip complete | PASS — service regression |
| Reception early release already recorded | Prevent conflicting school-boarded drop status | PASS — service regression |
| Guardian handover verification missing | Block handover | PASS — service regression |
| Schedule/start/progress/complete/cancel on real synthetic trip | Persist transitions and history | NOT TESTED end to end — no isolated database |
| Vehicle/driver replacement and parent/driver sync | Update authorized surfaces consistently | NOT TESTED end to end |

No real trip was started and no passenger event was created.

# Offline and sync tests

Android includes an offline queue and operation fallback for supported trip actions. The queue exposes status/conflict handling. GPS location samples are not queued for later replay; stale points should not be presented as live.

| Scenario                                            | Result                                                     |
| --------------------------------------------------- | ---------------------------------------------------------- |
| Queue/status/conflict UI source                     | SOURCE REVIEWED                                            |
| Supported passenger/operation retry and idempotency | SOURCE REVIEWED; backend/mobile tests pass                 |
| Offline start/end, restart, and reconnection        | NOT TESTED on device                                       |
| GPS offline/reconnection                            | NOT TESTED physically; code reports pending/failed status  |
| PWA offline operation queue                         | NOT PRESENT in reviewed web workspace                      |
| Duplicate sync after retry                          | Backend idempotency paths retained; no real record written |

Do not treat queued GPS as current location; no queued-GPS implementation was added.

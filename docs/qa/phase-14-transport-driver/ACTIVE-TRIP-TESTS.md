# Active trip tests

An active driver trip is `IN_PROGRESS`, or `DELAYED` with an actual departure time. This distinction is applied in native/web selection, GPS status, operation guards, and parent/mobile tracking queries.

| Workflow                                                         | Result                                                                  |
| ---------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Stop arrival and ordered stop completion                         | PASS — backend regression suite; actions require safe-stop confirmation |
| Delayed active trip retains passenger operations                 | PASS — new backend regression test                                      |
| Delayed active trip retains GPS updates                          | PASS — new backend regression test                                      |
| Delayed active trip remains in parent/mobile live tracking query | SOURCE REVIEWED; no multi-role runtime session                          |
| Delay report and resume paths                                    | SOURCE REVIEWED; no external notification was sent                      |
| Screen lock, app restart, network recovery                       | NOT TESTED on device                                                    |

Passenger completion and final inspection gates remain unchanged.

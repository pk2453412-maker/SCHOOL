# Start trip tests

Start requires a selected assigned trip, accepted driver context, and server-side departure preparation/clearance. The native screen keeps the pre-trip checklist and start action in the existing workflow; repeated or invalid transitions are rejected by the service.

| Scenario                                        | Result                                                                                |
| ----------------------------------------------- | ------------------------------------------------------------------------------------- |
| Start after manager-cleared inspection/manifest | SOURCE REVIEWED; synthetic UI test only                                               |
| Incomplete or failed inspection                 | PASS by server gate review; not live-run                                              |
| Duplicate start and assignment authorization    | SOURCE REVIEWED; service returns existing transition/assignment checks                |
| GPS permission unavailable                      | SOURCE REVIEWED; sharing status reports permission failure and trip state is separate |
| Delayed pre-departure trip can start            | SOURCE REVIEWED; it is not falsely classified as active without `actualDepartAt`      |
| Network loss during start                       | NOT TESTED live                                                                       |

No real trip was started.

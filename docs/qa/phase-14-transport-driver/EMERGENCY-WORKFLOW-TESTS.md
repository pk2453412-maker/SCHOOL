# Emergency workflow tests

Android has a confirmation-gated SOS screen and direct school/emergency contact fallback. The PWA exposes incident/report actions in its More panel. Backend operation records are idempotent and scoped to the assigned driver/trip.

| Scenario                               | Result                                                                            |
| -------------------------------------- | --------------------------------------------------------------------------------- |
| SOS server record and duplicate retry  | PASS — existing backend unit test                                                 |
| SOS confirmation and phone fallback UI | PASS — existing synthetic mobile UI test                                          |
| SOS with no active trip                | SOURCE REVIEWED — Android now does not select an upcoming duty as active SOS trip |
| Actual manager/guardian notification   | NOT TESTED — no external notification sent                                        |
| Live location attached to SOS          | NOT VERIFIED — no real GPS/device session                                         |

No real emergency alert was sent.

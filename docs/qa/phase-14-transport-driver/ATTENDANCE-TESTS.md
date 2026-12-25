# Driver and transport attendance tests

Driver self-attendance has a dedicated native screen and server route. Trip passenger attendance is stored through trip events/driver operation records, with tenant and assignment checks.

| Check                                            | Result                                                |
| ------------------------------------------------ | ----------------------------------------------------- |
| Driver check-in/out and attendance summary       | SOURCE REVIEWED; not written in QA                    |
| Passenger event idempotency and stop association | SOURCE REVIEWED; related backend tests pass           |
| Duplicate passenger event rejection              | PASS by service test/source review                    |
| Pickup/drop passenger reconciliation             | PASS by existing service gates; no real event created |
| Attendance correction/manager approval           | NOT TESTED — no isolated account/DB                   |

No real employee or passenger attendance was recorded.

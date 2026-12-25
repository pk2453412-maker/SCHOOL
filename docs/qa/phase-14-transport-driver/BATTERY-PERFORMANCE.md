# Battery and data performance

| Metric                        | Before                                               | After                                                  | Environment                  | Result             |
| ----------------------------- | ---------------------------------------------------- | ------------------------------------------------------ | ---------------------------- | ------------------ |
| Dashboard load                | Not measured                                         | Not measured                                           | No authenticated runtime     | NOT TESTED         |
| Map render                    | Not measured                                         | Not measured                                           | No live map/provider session | NOT TESTED         |
| Location interval             | Source: 15 s and 25 m distance threshold             | Same configured interval; duplicate task start guarded | Static source review         | PARTIALLY VERIFIED |
| Location payload age/accuracy | Server and client freshness/accuracy checks reviewed | Same safety gates; delayed departed trips accepted     | Unit tests                   | PASS for rules     |
| Battery use                   | Not measured                                         | Not measured                                           | No physical Android device   | BLOCKED            |
| Mobile data use               | Not measured                                         | Not measured                                           | No physical Android device   | BLOCKED            |
| Network recovery              | Not measured                                         | Not measured                                           | No device/network harness    | BLOCKED            |

No performance number is claimed from source inspection or unit-test duration.

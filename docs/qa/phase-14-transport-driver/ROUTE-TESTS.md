# Route tests

| Scenario                                     | Result                 | Evidence                                                                                                                   |
| -------------------------------------------- | ---------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Assigned route and route stop sequence       | PARTIALLY VERIFIED     | Workspace selects route and ordered stops; mobile UI test checks route screen rendering with synthetic fixture.            |
| Pickup/drop stop student counts              | PASS (automated rule)  | Counts now use matching direction, current effective dates, and route. Phase 14 unit test covers direction/date filtering. |
| Multiple route assignments and route changes | NOT TESTED             | Requires isolated transport database fixture.                                                                              |
| Route map and markers                        | NOT TESTED on live map | Source uses shared transport map component; no provider/runtime session.                                                   |
| External navigation                          | SOURCE REVIEWED        | Web links and native helper open external directions where coordinates exist.                                              |
| Road route accuracy                          | NOT VERIFIED           | ETA/deviation heuristics must not be treated as verified road navigation.                                                  |

Stop arrival/completion actions require the driver to confirm the vehicle is safely stopped and the server preserves configured stop order.

# Vehicle assignment tests

Driver workspace joins each visible trip to its assigned vehicle and returns vehicle number, registration, status, capacity, odometer, make/model, and fuel type. Vehicle documents and driver documents have separate driver screens. Assignment changes remain Transport Manager-controlled.

| Case                                                      | Result                                                                                              |
| --------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Source mapping from trip vehicle ID to displayed vehicle  | PARTIALLY VERIFIED — code reviewed; no database row comparison                                      |
| Vehicle change reflected after workspace refresh          | NOT TESTED — live manager-to-driver session unavailable                                             |
| No vehicle, replacement, maintenance, and branch mismatch | NOT TESTED — no synthetic assignment fixture                                                        |
| Driver cannot administer manager vehicle assignment       | PASS — driver routes expose assigned vehicle view and report workflows; management remains separate |

No vehicle assignment was written during QA.

# End-trip tests

The service requires passenger/stop reconciliation and final vehicle inspection approval before completion. Native completion now immediately clears driver location consent and requests native tracking shutdown after the server accepts completion.

| Check                                            | Result                                                                                              |
| ------------------------------------------------ | --------------------------------------------------------------------------------------------------- |
| Unresolved passenger blocks stop/trip completion | PASS — existing backend test                                                                        |
| Final approval required                          | PASS — existing backend test                                                                        |
| Completion endpoint transition and authorization | SOURCE REVIEWED; no live trip altered                                                               |
| Local Android tracking stop request              | SOURCE REVIEWED; no physical-device verification                                                    |
| Parent tracking termination                      | PARTIALLY VERIFIED — active-trip query excludes completed status; event freshness remains TTL-based |
| Trip history preservation                        | SOURCE REVIEWED — completion retains historical trip record                                         |

No real trip was ended.

# Cross-portal tests

| Flow                                                    | Result                                                                                                                 |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Transport Manager assignment → driver workspace refresh | SOURCE REVIEWED; no multi-role login session                                                                           |
| Driver delay → manager dispatch visibility              | Backend delay flow reviewed; no real notification sent                                                                 |
| Driver location → manager/parent telemetry              | Delayed active queries corrected; no runtime sync test                                                                 |
| Driver passenger events → school/parent view            | Existing event records and route-scoped service reviewed; no real event created                                        |
| Driver vehicle/route assignment change → trip roster    | Allocation/date/direction client selection corrected; no DB assignment changed                                         |
| Student identity/handover → guardian validation         | Existing backend relationship recheck retained; no guardian data used                                                  |
| Website/PWA ↔ Android                                   | Shared API contracts; PWA foreground GPS vs Android native background capability is an intentional platform difference |

The end-to-end synchronization verdict remains PARTIALLY VERIFIED until a synthetic isolated multi-role environment is available.

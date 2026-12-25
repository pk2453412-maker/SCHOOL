# Driver login tests

| Scenario                                                            | Result             | Evidence / blocker                                                                       |
| ------------------------------------------------------------------- | ------------------ | ---------------------------------------------------------------------------------------- |
| Shared school discovery and authentication route                    | NOT TESTED         | Auth is shared with the existing app; no synthetic account/session supplied.             |
| Driver employee mapping and role destination                        | PARTIALLY VERIFIED | Route policy and employee-scoped backend lookup exist; live login was unavailable.       |
| School/branch branding after login                                  | PARTIALLY VERIFIED | Driver workspace selects school/branch data from authenticated scope; no visual session. |
| Session persistence/restart/expiry/logout                           | NOT TESTED         | Requires a running authenticated app/device.                                             |
| Wrong-school or unrelated driver access                             | PARTIALLY VERIFIED | Server derives employee link from session and tests cover unrelated driver rejection.    |
| Driver with/without assignment, substitute, leave, inactive account | NOT TESTED         | No isolated synthetic DB fixture was available.                                          |

No real credentials were used or recorded.

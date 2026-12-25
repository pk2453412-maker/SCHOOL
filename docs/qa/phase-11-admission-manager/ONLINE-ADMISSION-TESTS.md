# Online admission tests

| Case | Expected | Result |
|---|---|---|
| Missing session configuration | Public form is not offered; API rejects submission | Source fix present; DB/API runtime blocked |
| Closed or future/past date window | Form is closed; server rejects stale client submissions | Helper test PASS; DB/API runtime blocked |
| Unconfigured class | Server rejects class outside configured list | Helper test PASS; DB/API runtime blocked |
| Public page type creation | `online-application` appears in Phase 11 registry | PASS, registry test |
| Required step navigation | Missing student/guardian/address fields stop next step | PASS, CMS wizard test |
| Application acknowledgement and status token | Reference and private tracking token are returned | Source exists; no isolated DB/email runtime |
| Website/PWA mobile browser journey | Responsive completion and refresh behavior | BLOCKED, no authenticated public QA fixture |
| Branch-specific public application | Correct branch is selected and saved | One config can be inferred; multi-branch selector/runtime remains a gap |

The browser wizard has no persistent draft. It does not claim an application fee or payment completion.

# Application approval tests

| Check | Result |
|---|---|
| Review status schema and allowed transitions | Existing package policy; source unit coverage |
| Review action requires admission review permission | Source permission check found |
| Concurrent review status read/update | Fixed with row lock; database concurrency test blocked |
| Branch-scoped reviewer can only review same-branch applications | Fixed in source; authenticated DB test blocked |
| Reject/approve runtime and audit history | Source found; no synthetic DB session |
| Correction request with applicant-facing remarks | Missing; no correction API/message workflow |

No approval was issued during this run.

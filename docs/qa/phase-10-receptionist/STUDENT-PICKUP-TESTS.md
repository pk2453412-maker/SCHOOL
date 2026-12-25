# Student pickup / early departure tests

| Check | Evidence | Result |
|---|---|---|
| Guardian must have active verified link and authorized pickup relationship | Service and schema source inspection | PASS (source) |
| Staff rejection and independent staff release | Phase 09 component test 7; service checks guardian and releasing users differ | PASS (component/source) |
| Release record requires identity verification and records staff/time | Service/schema checks | PARTIALLY VERIFIED; DB runtime blocked |
| Gate-security handoff, student/guardian display correctness, notifications | No cross-portal DB session | BLOCKED |
| Auto-approval or bypass of guardian verification | Not introduced; existing verification requirements retained | PASS (source review) |


# Bug Fix Register — Phase 5

| ID | Area | Root cause | Repair | Regression evidence | Status |
| --- | --- | --- | --- | --- | --- |
| MOB5-001 | Teacher attendance | Save handler swallowed write/offline failure; submit continued | Split persistence from UI wrapper and require successful save before submit | `attendance-submission.test.ts` (success, false, thrown save) | FIXED |
| MOB5-002 | Parent child privacy | Child switch changed query keys but left old child records cached and did not pass cancellation signal | Cancel old child queries, remove private old-child cache, pass signal through Parent reads | `parent-child-query-cache.test.ts`, `mobile-ui-states.test.tsx` | FIXED |
| MOB5-003 | Parent results | UI expected flattened title/grade fields while service returns nested examination/class and result summary | Added API-shape mapper using nested names, overall grade and percentage | `parent-result-summary.test.ts` | FIXED |
| MOB5-004 | Parent academics errors | Homework/result query failure was rendered as an empty list | Add retryable request error states | Parent screen UI regression in `mobile-ui-states.test.tsx` | FIXED |
| MOB5-005 | Parent navigation | Messages existed only as a hidden route, leaving four tabs instead of required five | Expose Messages as the Updates tab | Typecheck and route source review; native navigator not device-tested | FIXED |
| QA5-001 | Unit test safety | Default Vitest suite included visual capture tests; global HTTP was not denied | Exclude visual capture suite and stub global fetch to fail closed by default | Full mobile unit suite passes without visual capture or live HTTP | FIXED |
| QA5-002 | Shared approvals UI test | A backend response assertion used Testing Library's default one-second wait and intermittently expired under a cold single-worker run | Retain both response assertions and allow up to five seconds for the UI update | Final full suite passes | FIXED |
| MOB5-006 | Teacher marks and homework | Numeric fields accepted malformed, negative, over-maximum or excessive-precision marks | Added shared hundredth-precision validation for homework creation, marks entry and submission grading | `marks-validation.test.ts`; 71-test mobile suite | FIXED |

| MOB5-007 | Parent attendance and homework | The screen read attendance from a flat response and expected `subjectName` for homework | Read the selected child's monthly register from `children` and subject name from `subject.name` | UI test asserts selected-child visibility and nested subject text | FIXED |
| MOB5-008 | Parent results | The verified guardian endpoint omitted linked-guardian authorization when opening the examination transaction | Enable the existing linked-guardian mode and retain the relationship and publication assertions | Dedicated authenticated integration runner | RETEST REQUIRED |
| MOB5-009 | Parent documents | The screen called GET on a POST-only list route | Use the documented read POST and the separate authorized GET download | Dedicated authenticated integration runner | RETEST REQUIRED |

See [the screenshot manifest](SCREENSHOT_MANIFEST.md) and [remaining blockers](REMAINING_BLOCKERS.md).

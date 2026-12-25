# Application form tests

| Check | Result |
|---|---|
| Required student/guardian/address step navigation | PASS, CMS wizard component test |
| Configured class list and session supplied to the public wizard | Source fix; service integration blocked |
| Public submission rejects closed session, invalid dates and unavailable class | Source fix; helper unit cases PASS; DB/API integration blocked |
| File total is limited to six and successful uploads are retained | Source fix; upload endpoint runtime not run |
| Form version isolation by session/branch | Source fix; PostgreSQL integration not run |
| Configured fields/custom responses appear in the public wizard | FAIL / missing; wizard remains fixed-field |
| Draft save/resume, browser refresh recovery and offline queue | FAIL / missing |
| Review page edit and applicant correction | FAIL / missing |

The schema keeps DOB optional and does not add additional mandatory personal fields.

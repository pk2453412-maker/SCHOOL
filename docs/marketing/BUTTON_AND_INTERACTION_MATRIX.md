# Button and Interaction Matrix

This is a record of exercised controls, not a count of every button on every page.

| Control group | Exercised | Result / limit |
|---|---|---|
| Desktop Platform menu | Open, Escape, outside click, focus return (browser and existing component tests) | Pass |
| Mobile marketing menu | Open and Escape; close button restores focus (browser and component tests) | Pass |
| Campus wings | Finance and mobile building selected in tests; Academic Hall selected in browser | 3 of 7 distinct wings exercised; the other four remain unverified individually. |
| School-day timeline | Classroom Learning and Fees/Parent Communication selected | Visible chapter changes; not all five chapters independently exercised. |
| Homepage product workbench | Attendance and Finance selected | Visible workspace changes. |
| Mobile identity preview | Oxford International Academy and Green Valley School selected | Preview identity updates; no store links are represented. |
| Role selector | Teachers selected in unit test | One alternate role exercised. |
| Workflow diagram | Structured Term Fee & Receipt Flow selected | Receipt workflow content appears. |
| FAQ | Data ownership disclosure expanded | State changes and answer appears. |
| Guided product demo | All seven product stops selected in regression test | One main landmark persists; the container heading remains unique. |
| Template gallery and studio | Search for a category, edit sample school name, mobile viewport, and internal About preview link | Filtering and isolated preview changes work; link remains within preview. |
| Pricing | Student-count slider and approved/unapproved catalog states | Recommendation presentation changes; no price is invented when catalog is unavailable. |
| Demo form | Privacy notice required, valid sample payload, mocked success, and 503 failure | Client validation and honest error state are covered by unit tests. No database record was created. |

No exhaustive click-by-click crawl of every external link or every form input on every route was performed. Database persistence, sales assignment, follow-up, notifications, and deduplication remain unverified at runtime.

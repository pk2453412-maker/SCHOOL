# Cross-portal tests

| Workflow | Expected | Actual / status |
| --- | --- | --- |
| HR creates driver → Transport sees employee | Same authorized employee and branch | NOT TESTED end to end |
| Transport assigns vehicle/route → Driver sees assignment | Consistent vehicle and trip | NOT TESTED end to end |
| Admission/student/parent requests transport | Request is reviewed under existing approval | NOT TESTED end to end |
| Transport allocates student → Parent/student see route and stops | Correct child association | NOT TESTED end to end |
| Transport fee → Accountant / parent sandbox payment | Correct approved amount and balance | NOT TESTED; no payment attempted |
| Driver starts trip/location/pickup/drop → Transport dashboard updates | Correct state, freshness and guardian | NOT TESTED with accounts; service guards covered by unit tests |
| Vehicle created on website → Android/PWA | Same persisted vehicle and tracker reference | API/schema tests PASS; sync workflow NOT TESTED |
| Android allocation/trip update → website/PWA | Same authorized record | NOT TESTED end to end |
| Branch/session switch | Records follow current school context | Branch query regression PASS; live session switch NOT TESTED |

No real notification, payment, trip, passenger event or cross-portal record was created.

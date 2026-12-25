# Enrollment tests

| Check | Result |
|---|---|
| Conversion requires `ACCEPTED_FOR_NEXT_STEP` and locks the application row | Source found |
| Already-converted application is rejected | Source found |
| Preferred branch mismatch is rejected | Fixed in source; integration test blocked |
| Student, student admission and enrollment records are created | Source path found; DB not executed |
| Admission number allocator, class/section and roll assignment | Existing conversion service; isolated DB assertion not run |
| Capacity and duplicate student handling | Source checks found; DB result not compared |
| Parent login/account provisioning | Not in conversion flow; guardian record/relationship only |
| Complete enrollment → ID card/document output | Not end-to-end verified |

No student or enrollment record was created in this run.

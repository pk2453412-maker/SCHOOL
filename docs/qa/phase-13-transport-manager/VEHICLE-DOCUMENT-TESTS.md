# Vehicle document tests

Vehicle document APIs, mobile `vehicle-docs`, dashboard expiry data, and private file handling were discovered. The dashboard now queries documents only for visible vehicle IDs.

| Case | Expected | Actual / status |
| --- | --- | --- |
| Branch dashboard document list | Only documents for visible vehicles | PASS — Phase 13 query regression |
| Private upload executable/PDF checks | Reject disguised executable; accept supported PDF | PASS — existing transport backend regression suite |
| Valid, today, expired, missing or renewed expiry dates | Follow configured expiry bucket/reminders | NOT TESTED against DB fixtures |
| Preview, download, replace, verify and renewal history | Preserve permission and document status | NOT TESTED end to end — no synthetic test-only files |

No real document was uploaded or downloaded.

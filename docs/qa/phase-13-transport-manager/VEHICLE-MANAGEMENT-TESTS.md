# Vehicle management tests

## Surface and checks

Website `/portal/transport/vehicles`, Android `vehicles` and `fleet`, plus `/api/v1/school/transport/vehicles` were discovered. The service uses school and branch authorization and persists vehicle status, capacity, odometer and optional GPS device reference.

| Case | Expected | Actual / status |
| --- | --- | --- |
| Create schema with valid optional GPS reference | Accept a trimmed, bounded reference | PASS — domain schema assertion |
| Reserved driver-phone reference used as hardware ID | Reject to keep tracker and phone IDs distinct | PASS — domain schema assertion |
| GPS hardware reference omitted | Preserve normal vehicle registration | PASS by optional schema contract; full DB write not run |
| Duplicate configured tracker reference | Reject duplicate within the school | PASS — service regression (`GPS_DEVICE_IN_USE`) |
| Signed ping with another device’s reference | Reject before recording coordinates | PASS — service regression (`GPS_DEVICE_MISMATCH`) |
| Full add/edit/archive/search/refresh workflow | Persist and display exactly once | NOT TESTED end to end — no authenticated PostgreSQL fixture |

Registration number, photograph, branch, assignment, import/export and historical refresh workflows were not manually exercised. No vehicle record was created in production.

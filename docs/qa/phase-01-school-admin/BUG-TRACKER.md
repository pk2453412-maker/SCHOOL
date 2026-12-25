# School Admin bug tracker

| ID | Priority | Issue | Root cause | Fix applied | Retest | Status |
| --- | --- | --- | --- | --- | --- | --- |
| SA-PWA-001 | P1 | An installed School Admin PWA opened the self-service selector at `/portal/self-service`, which is for student, parent, teacher and employee identities and has no School Admin workspace entry. | The shared portal manifest hard-coded a self-service start URL. | Changed manifest `id` and `start_url` to the role-aware `/portal/` entry; updated the description; added a regression test that checks standalone mode, scope and start URL alignment. | Manifest test passed after the final change. Actual installed-app launch still needs browser verification. | Fixed in source; runtime retest blocked. |

## Environment and verification blockers

- No database-backed School Admin workflow was run. The isolated QA setup could not connect because Docker Desktop’s Linux engine was unavailable.
- No real or production records were created, changed, or deleted.
- The production web build stopped at Node heap exhaustion twice (default ~2 GB and a 3 GB retry); the host reports 8 GB total RAM.
- No Android emulator/device or `adb` executable was available. The Android JS bundle export succeeded, but device behavior remains unverified.
- No additional confirmed product defects were found in the source and automated coverage inspected so far. Unverified workflows are tracked as blocked in the final report, not treated as passing.

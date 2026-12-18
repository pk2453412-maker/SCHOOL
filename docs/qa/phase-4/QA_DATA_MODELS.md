# QA data models

The additive migration `20270423000100_qa_control_center` adds:

- `QaTestRun`: fixed profile, owner, build revision, idempotency, retry chain, status, counts, current test, heartbeat, cancellation, and resource metadata.
- `QaTestResult`: stable run/test/attempt key, status, module/role/route/browser/device fields, sanitized expected/actual/failure details, and source reference.
- `QaExecutionEvent`: monotonically sequenced run events.
- `QaArtifact`: supported artifact type, content type, relative storage key, size, SHA-256, and run relation.
- `QaCoverageSnapshot`: code or feature coverage observations with source revision and inventory snapshot.
- `QaBug`, `QaBugOccurrence`, and `QaBugVerification`: deduplicated findings, evidence links, lifecycle, and passing verification history.
- `QaReleaseReport`: immutable readiness result, gates, source revision, environment label, and generation owner.
- `QaControlConfig`: reserved for reviewed control metadata; runtime profile limits are currently fixed in code.

Run results are unique by run, stable test key, and attempt. Run/event, profile/date, status/date, module/role, and source revision indexes support bounded reads. QA tables force row-level security and require the existing platform membership transaction setting. The migration and generated Prisma client have been validated locally, but the migration has not been deployed to a database.

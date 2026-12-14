# Public Form Submission Test Report

## Results

| Flow | Local UI and unit evidence | Direct local API evidence | Outcome |
|---|---|---|---|
| Book a demo | Required fields, interest selection, privacy acknowledgement, mocked success, and mocked failure paths are covered in marketing tests. | Valid synthetic payload returned HTTP 503 `PERSISTENCE_UNAVAILABLE`. | Validation works; real persistence is blocked by missing database configuration. |
| Contact inquiry | Category selection, required fields, privacy acknowledgement, mocked success, and mocked failure paths are covered in marketing tests. | Valid synthetic payload returned HTTP 503 `PERSISTENCE_UNAVAILABLE`. | Validation works; real persistence is blocked by missing database configuration. |

Both direct requests used local `localhost:3000`, fictional school/contact data, `example.invalid` email addresses, and promotional consent set to false. No live person was contacted. No lead was persisted.

## Resilience and privacy checks

- The API rejects unknown payload fields and validates formats, lengths, enums, and affirmative consultation privacy acknowledgement.
- Promotional consent is represented separately from consent to process a consultation.
- The routes apply per-process limits of 8 demo requests and 10 contact inquiries per minute per client key.
- Storage failures return an explicit service-unavailable response instead of a success message.
- Duplicate persistence, retry after a committed record, honeypot behavior, rate-limit thresholds, and notification delivery were not exercised against staging.

Repeat valid submissions on staging with synthetic data after `DATABASE_URL` and the approved notification sandbox are configured. Verify the created record and its consent/activity events; test one idempotent replay, one validation error and the service outage state. Do not use production contacts for QA.

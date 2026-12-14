# Sales CRM Verification

**Status: BLOCKED for live persistence.** The local implementation and boundary checks are present, but a database-backed CRM workflow could not complete in this environment.

## Evidence

- `POST /api/v1/public/demo-requests` and `POST /api/v1/public/contact-inquiries` validate strict payloads, rate-limit requests, and delegate to transaction-backed lead creation.
- The service creates a sales lead, consent record, activity history, and idempotency key in the public sales transaction. Promotional consent is separate and optional. Meeting times and external email delivery are not falsely confirmed by the local service.
- On 14 December 2026, valid synthetic local requests to both endpoints returned HTTP 503 `PERSISTENCE_UNAVAILABLE`. `DATABASE_URL` was absent. The fixture used `example.invalid` email addresses and did not create a lead or contact a person.
- Marketing server tests cover input validation and mocked persistence paths as part of the 30-test marketing suite. This does not replace a live staging transaction.

## Not verified

No real or synthetic CRM record, lead reference, assignment, sales-user authorization, follow-up task, notification, duplicate replay against stored data, UTM attribution, or dashboard workflow was verified. No staging CRM or database was configured. No actual fictional test lead reference exists to report.

## Required to close

Configure the approved staging database and authorized platform sales role. Submit clearly marked synthetic demo and contact requests on staging, then verify lead, consent, activity, idempotency, assignment, and follow-up records in the CRM UI and database. Confirm notification delivery using the approved sandbox channel. Keep launch gated until those checks pass.

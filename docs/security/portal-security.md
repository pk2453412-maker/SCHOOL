# Portal security controls and gaps

Implemented controls include server-resolved school membership; membership-bound account links; verified guardian relationships and per-domain capability flags; own-student result reads; published-result and published-grade filtering; classroom/enrollment/audience checks for student homework; linked-child scoping for parent homework; own-employee attendance, leave, payslip listing, and private payroll PDF access; no-store same-origin portal API requests; query-cache clearing on workspace context changes; and a service worker that bypasses private responses.

The portal layout is not an authorization boundary. Protected domain services recheck identity and scope. No client-supplied school, student, child, employee, or storage key is accepted for current self-service operations.

Employee tasks and asset assignments are resolved from the active employee account link on every request and constrained by current branch authorization. Task transitions use a conditional update and an audit event. Parent finance ledger requests reuse finance authorization, include only issued invoices for linked guardians, and receipt downloads repeat the guardian fee-scope check.

Not verified: live PostgreSQL RLS with restricted runtime credentials, cross-school attack tests, guardian revocation during an in-flight download, CSRF behavior under production proxy configuration, automated shared-device logout/session revocation, rate limits, MFA/device management, browser accessibility, and three-school end-to-end journeys. Do not call the portal production-ready until those tests and remaining workflows are complete.

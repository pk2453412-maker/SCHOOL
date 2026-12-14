# Incident Response Runbook

This is a preparation checklist. No production incident tooling, on-call roster, or notification provider was verified during Phase 30.

## First response

1. Record report time, reporter, affected environment, observed behavior, and evidence location. Do not copy secrets or student records into tickets.
2. Assign an incident lead and a technical owner from the organization's approved roster.
3. Preserve relevant application, Nginx, database, provider, and deployment logs under the approved retention policy.
4. Contain through the documented service/domain/provider controls; avoid destructive database or storage actions.
5. Revoke suspected sessions/credentials and rotate secrets through the approved secret-handling process.
6. Assess student/guardian data exposure, tenant scope, payment impact, and legal notification obligations with the privacy/legal owner.
7. Restore from a verified clean backup only after integrity and authorization review. Preserve evidence and audit history.
8. Record timeline, root cause, affected tenants, corrective actions, communications, and post-incident tests.

## Readiness gaps

- Production contacts and escalation thresholds are not configured in this repository.
- Alert delivery and centralized production log access have not been tested.
- Backup restoration and disaster recovery have not been exercised here.
- Privacy/legal notification procedure requires organization-specific approval.

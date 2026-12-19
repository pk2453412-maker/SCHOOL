# Mobile API Integration Report

## Summary
The mobile application interacts exclusively with the production-ready REST API backend via `@arclivo/api-client` and `@arclivo/portal-core`.

## Core API Contract Patterns
1. **API Versioning:** Enforced `X-Api-Version: 2026-02-01` header on all HTTP requests.
2. **Correlation IDs:** Auto-generated `X-Correlation-ID` header attached to every outgoing request for end-to-end request tracing.
3. **Idempotency:** Unique `Idempotency-Key` headers on non-idempotent write operations (fee collections, leave submissions, book issues, stock transfers).
4. **Tenant Isolation:** Enforced `X-School-Id` and `X-Branch-Id` headers validated server-side against the user's active token session.

## Verified Endpoint Categories
- `/api/v1/schools/discovery`: Multi-tenant school search and domain resolution.
- `/api/v1/auth/*`: Authentication, token refresh, password recovery, session revocation.
- `/api/v1/student/*`: Student dashboard, homework, timetable, results, fees, LMS.
- `/api/v1/parent/*`: Multi-child overview, child switching, fee payment sandbox, leave requests.
- `/api/v1/teacher/*`: Attendance submission, homework creation, marks entry, syllabus.
- `/api/v1/school/admin/*`: Operational metrics, approval workflows, saved reports.
- `/api/v1/employee/*`: Personal check-in/out, leave balance, payslips, assigned duties.
- `/api/v1/school/hr/*`: Staff directory, onboarding checklist, recruitment pipeline, payroll runs.
- `/api/v1/school/finance/*`: Daily collections, fee account ledger, receipts, expense management.
- `/api/v1/school/admissions/*`: Visitor desk, enquiries follow-up, student enrollment conversion.
- `/api/v1/school/library/*`: Book catalog, circulation desk, issue/return/renew, reservations.
- `/api/v1/school/transport/*`: Vehicle directory, route schedules, trip status, student boarding.
- `/api/v1/school/hostel/*`: Room directory, bed allocation, resident roll-call, gate-pass release/return.
- `/api/v1/school/inventory/*`: Item directory, stock receipt, issue requests, transfer lifecycle.
- `/api/v1/school/website/*`: CMS pages, website checklist, mobile preview status.

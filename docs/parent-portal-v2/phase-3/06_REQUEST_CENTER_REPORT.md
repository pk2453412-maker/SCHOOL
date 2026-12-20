# Phase 3 — Request Center & Support Report

- `/portal/parent/leave` upgraded with `ParentPageHeader` wrapping existing `ParentLeavePanel` (no direct attendance mutation; submits through approval workflow).
- Unified request history & general school support continue to use `/portal/account/requests` inside `ParentPortalShell` for parent-only actors (`ServiceRequestsPanel.test.tsx`: 2/2 PASS).
- `/portal/parent/help` provides parent-specific FAQs and school support request entry without fabricated phone numbers, emails, or response times.
- Hostel outing/leave requests submit directly via `POST /api/v1/school/self-service/parent/hostel/leave` for warden approval.
